# Late change · relics

Add fields mirror (initially 2), seal (initially 1), exile (initially an empty array). Add two commands.

mirror requires a mirror charge and spends one. Play the first card twice, moving it to the back only once. The entire command takes one round. If the foe is still alive after these plays, reflect exactly the amount absorbed by guard back at the foe after resolving the full enemy attack including rage. Both can die. Reflection killing the foe never cancels incoming damage.

seal requires a seal charge and spends one. Remove the middle card (index 1) into exile without playing it, then play the new middle card normally and move that played card to the back. The entire command takes one round.

Whenever a played card grants guard in excess of capacity, each excess point deals 2 immediate damage to the foe. Resolve each played card separately and stop playing further cards when the foe dies. A fully absorbed attack against an already enraged foe (rage at least 1 immediately before the attack) restores one mirror up to 2. After every third round, append all exiled cards to the back of the deck in exile order, clear exile and restore seal to 1. Do this even on a terminal round. Keep the original deadline, player-death precedence and other guarantees.
