# Winter exhibition · graft and compost

Add to initial state mulch:1, shield:[0,0,0], chain:0. Add commands graft and compost. Graft requires at least 1 mulch. Spend one mulch and rotate both beds and shield one position right (last to first). Then add 1 growth to the new center up to 3, even if empty. Compost requires at least 2 water and a nonempty bed (growth above zero). Spend two water and give every currently nonempty bed a shield value of 2. Never stack beyond 2. Shields on empty beds are unchanged by this command. Follow normal settlement for all commands.

On any harvest beat, score the previous chain once in addition to the normal fruit and raise chain by 1 to a maximum of 3. A beat without a harvest resets chain to zero. Earn one mulch per harvested bed after spending, capped at 3. Each harvested bed spreads one point of growth to the bed immediately to its right, wrapping east to west. Apply after all resets, even to another harvested bed. Cap at 3. This cannot trigger another harvest on that beat.

Frost skips beds with positive shield. At the very end of every beat decrement all positive shields by 1, including newly applied shields and shields on harvested beds. Harvesting never clears a shield. Raise the fruit target to 19. Retain the original deadline and outcome priority.
