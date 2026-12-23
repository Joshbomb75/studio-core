# Late change · conductor

Add fields echo (initially 1), hold (initially 2) and bank (initially an empty array). Two commands join the originals.

hold uses one hold and is legal only with a charge and at least one occupied pad before the command. Add 1 heat. This beat still advances turn. Skip ticking the occupied pads this beat.

echo uses one echo and requires a nonempty bank at the start. Add 2 heat. Before the ordinary tick, reload every currently empty pad named in the bank with its original duration. Occupied pads keep their remaining time. This command stays legal even when all named pads are busy.

Bank the indexes (zero-based, ascending) of the most recent beat with any rings. Keep the bank through silent beats. Echo consumes the previous bank completely, even if nothing could be loaded. New rings on that beat can create another bank. Each beat with at least two rings earns an echo charge after spending, capped at 2. Add one bonus point per pair of simultaneous rings. Apply all other original scoring, silence, cooling and outcome rules. The concert still ends at the original deadline.
