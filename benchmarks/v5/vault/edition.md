## Kiln Nine · a tile-combining puzzle

Initial state {"turn":0,"row":[0,0,0,0],"score":0,"status":"live"}. Commands one, two, three and four drop the next tile in the corresponding empty slot from left to right. Occupied slots reject a drop. The supply cycles 1,1,2,1,2,2 starting at turn 0. Each action consumes one turn.

After the drop, remove gaps by sliding all tiles left without changing their order. Scan the packed tiles once from the left. Adjacent equal values combine into one tile of double value and score that new value. Neither input nor the resulting tile can participate in any other merge during that scan. Pack left again and fill empty slots with zeros. Advance turn. At score 20 or above win. Otherwise lose at turn 10 or if there is no empty slot. Status is live, won or lost.
