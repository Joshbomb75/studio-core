## Velvet Fang · tactical card duel

Defeat an automaton within 9 rounds. The top three cards of a cycling deck are your hand. Initial state is {"turn":0,"deck":[1,2,3,2,1,3],"hp":8,"foe":18,"guard":0,"rage":0,"status":"live"}. Commands first, second, third play the corresponding card in the current hand. Move it to the end of the deck. Type 1 deals 4 damage. Type 2 adds 4 guard. Type 3 deals 1 damage and adds 2 guard. Guard carries over to later rounds with a maximum of 5 at all times.

Increase turn by one. If alive the foe attacks for 2, 3, 5 repeating in that order plus the rage at the start of this attack. Guard absorbs points one for one before hp. Fully absorbing an attack increases rage by one (cap 3), otherwise rage resets to zero. Never attack after the foe dies. The player's hp and foe health never go below zero. Resolve player death (lost), then foe death (won), then deadline (lost), otherwise continue (live).
