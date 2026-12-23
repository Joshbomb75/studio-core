using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Invoked by check.py from a private working folder. All input goes to this view.
sealed class Preview : Form
{
    readonly WebView2 view = new() { Dock = DockStyle.Fill };
    readonly List<string> problems = new();
    CoreWebView2 Browser => view.CoreWebView2;
    int result = 1;

    [STAThread]
    static int Main()
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        using var form = new Preview();
        Application.Run(form);
        return form.result;
    }

    protected override bool ShowWithoutActivation => true;

    Preview()
    {
        ShowInTaskbar = false;
        Opacity = 0;
        FormBorderStyle = FormBorderStyle.None;
        ClientSize = new Size(1200, 800);
        Controls.Add(view);
        Shown += async (_, _) => {
            try {
                using var plan = JsonDocument.Parse(File.ReadAllBytes("plan.json"));
                await Run(plan.RootElement);
                result = 0;
            } catch (Exception e) {
                Console.Error.WriteLine(e.Message);
            } finally {
                view.Dispose();
                Close();
            }
        };
    }

    Task<string> Send(string method, object args) =>
        Browser.CallDevToolsProtocolMethodAsync(method, JsonSerializer.Serialize(args))
               .WaitAsync(TimeSpan.FromSeconds(8));

    // An in-document anchor may survive a reload. Keep the file and query exact.
    static bool SamePage(string candidate, string url) =>
        candidate == url || candidate.StartsWith(url + "#", StringComparison.Ordinal);

    async Task OpenPage(string url, bool reload = false)
    {
        var done = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        void Finish(object sender, CoreWebView2NavigationCompletedEventArgs e) => done.TrySetResult(e.IsSuccess);
        Browser.NavigationCompleted += Finish;
        try {
            if (reload) Browser.Reload();
            else Browser.Navigate(url);
            if (!await done.Task.WaitAsync(TimeSpan.FromSeconds(15)) || !SamePage(Browser.Source, url))
                throw new Exception("Page did not open as requested");
        } finally { Browser.NavigationCompleted -= Finish; }
    }

    async Task PressAt(double x, double y)
    {
        await Send("Input.dispatchMouseEvent", new {type="mouseMoved", x, y});
        foreach (var type in new[] {"mousePressed", "mouseReleased"})
            await Send("Input.dispatchMouseEvent", new {type, x, y, button="left", clickCount=1});
    }

    async Task Key(string label, int vk)
    {
        string key = label == "Space" ? " " : label.Length == 1 ? label.ToLowerInvariant() : label;
        string code = label.Length > 1 ? label : (char.IsDigit(key[0]) ? "Digit" : "Key") + key.ToUpperInvariant();
        string printable = key.Length == 1 ? key : key == "Enter" ? "\r" : "";
        foreach (var type in new[] {"keyDown","keyUp"})
            await Send("Input.dispatchKeyEvent", new {type, key, code, windowsVirtualKeyCode=vk,
                         nativeVirtualKeyCode=vk, text=type=="keyDown" ? printable : ""});
    }

    async Task Action(JsonElement step, string url)
    {
        var value = step[1];
        switch (step[0].GetString()) {
            case "key":
                await Key(value[0].GetString(),value[1].GetInt32());
                break;
            case "tap":
                await PressAt(value[0].GetInt32(),value[1].GetInt32());
                break;
            case "click":
                var raw = await Browser.ExecuteScriptAsync(
                    "(()=>{const e=document.querySelector("+JsonSerializer.Serialize(value.GetString())+
                    ");if(!e||e.disabled||!e.getClientRects().length)return null;"+
                    "e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();"+
                    "return [r.left+r.width/2,r.top+r.height/2]})()");
                var pos = JsonSerializer.Deserialize<double[]>(raw);
                if (pos == null || pos.Length != 2) throw new Exception("Missing or disabled target");
                await PressAt(pos[0],pos[1]);
                break;
            case "reload":
                await OpenPage(url,true);
                break;
            case "wait":
                await Task.Delay(value.GetInt32());
                break;
            case "shot":
                var label = value.GetString();
                var text = await Browser.ExecuteScriptAsync("document.body.innerText.slice(0,1200)");
                Console.WriteLine($"{label} page text {text}");
                var frame = await Send("Page.captureScreenshot",new {format="png"});
                using (var data = JsonDocument.Parse(frame))
                using (var file = new FileStream(Path.Combine("..",label+".png"),FileMode.CreateNew))
                    file.Write(data.RootElement.GetProperty("data").GetBytesFromBase64());
                break;
            default: throw new Exception("Unsupported action");
        }
    }

    async Task Run(JsonElement plan)
    {
        string url = new Uri(plan.GetProperty("page").GetString()).AbsoluteUri;
        var options = new CoreWebView2EnvironmentOptions {
            AdditionalBrowserArguments = "--disable-background-networking --disable-component-update "+
                "--disable-sync --disable-default-apps --disable-domain-reliability --no-pings "+
                "--host-resolver-rules=\"MAP * ~NOTFOUND\""
        };
        var env = await CoreWebView2Environment.CreateAsync(null,Path.GetFullPath("profile"),options)
                                                .WaitAsync(TimeSpan.FromSeconds(15));
        await view.EnsureCoreWebView2Async(env).WaitAsync(TimeSpan.FromSeconds(15));
        File.WriteAllText("runtime.txt",env.BrowserVersionString);
        Browser.Settings.AreHostObjectsAllowed = false;
        Browser.Settings.IsWebMessageEnabled = false;
        Browser.Settings.AreDefaultScriptDialogsEnabled = false;
        Browser.NavigationStarting += (_,e) => {
            if (!SamePage(e.Uri, url)) { e.Cancel = true; problems.Add("Navigation"); }
        };
        Browser.NewWindowRequested += (_,e) => { e.Handled = true; problems.Add("New window"); };
        Browser.DownloadStarting += (_,e) => { e.Cancel = true; problems.Add("Download"); };
        Browser.PermissionRequested += (_,e) => { e.State = CoreWebView2PermissionState.Deny; problems.Add("Permission"); };
        Browser.ProcessFailed += (_,e) => problems.Add("Browser failure");
        Browser.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        Browser.WebResourceRequested += (_,e) => {
            if (SamePage(e.Request.Uri, url) && e.Request.Method == "GET") return;
            e.Response = env.CreateWebResourceResponse(null,403,"Not in page","");
            problems.Add("Extra resource");
        };
        Browser.GetDevToolsProtocolEventReceiver("Runtime.exceptionThrown").DevToolsProtocolEventReceived +=
            (_,e) => problems.Add("Page exception");
        await Send("Runtime.enable",new {});
        await Send("Emulation.setDeviceMetricsOverride",new {
            width=plan.GetProperty("width").GetInt32(), height=plan.GetProperty("height").GetInt32(),
            deviceScaleFactor=1, mobile=false
        });
        await OpenPage(url);
        foreach (var step in plan.GetProperty("steps").EnumerateArray()) {
            await Task.Delay(160);
            if (problems.Count > 0) break;
            await Action(step,url);
        }
        await Task.Delay(150);
        if (problems.Count > 0) throw new Exception("Capture incomplete. "+string.Join(", ",problems));
    }
}
