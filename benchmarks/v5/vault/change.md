# Reverse kiln · switch direction and bank a tile

Add to initial state side:0, flips:2, pocket:0, combo:0. Side 0 means pack and scan starting at the left. Side 1 means pack and scan starting at the right. Keep the physical row in left-to-right order. Supply is still indexed by turn even if a command skips a tile.

Add flip, legal with a remaining flip. Spend one, toggle side, skip the current supply tile and settle without dropping. Add swap, legal whenever the pocket is empty OR a slot is open. Store the current supply tile in the pocket. If the pocket previously held a tile, drop that old value into the open slot nearest the packing side first. When the pocket was empty the row gets no tile. All actions, including flip and swap, settle, advance turn and use the same end checks.

If there was a merge, add the previous combo once to the total score and raise combo by 1 to a maximum of 3. Otherwise reset combo to zero. If two pairs merge in the same scan, restore one flip after spending, capped at 2. The scan still happens only once. Change the target to 25. Lose on turn 10 if short. Before then, a full board only loses if there is no legal command (consider both new commands). Keep victory precedence.
