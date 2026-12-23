## Copper Choir · rhythm factory

You run a three-pad foundry. Supply the evening concert by scoring 18 points in 12 beats. Play one command per beat. Initial state is {"turn":0,"pads":[0,0,0],"heat":0,"score":0,"streak":0,"status":"live"}. Pads hold remaining beats. Commands left, middle and right load the corresponding empty pad with duration 2, 3 and 4 respectively. Each load adds 2 heat. An occupied pad cannot be loaded. Command rest reduces heat by 2 to a minimum of zero.

After the command, advance turn by one and tick all positive pads down once, including newly loaded ones. Every pad reaching zero in this tick rings, scoring its original duration. If anything rang, add the previous streak to the score once and increase streak by one. Otherwise reset streak to zero. Each ringing pad sheds one heat, never below zero. Finish settlement before checking outcomes. Heat 6 or above loses, then reaching 18 wins, then turn 12 loses. Otherwise continue. Status values live, won, lost.
