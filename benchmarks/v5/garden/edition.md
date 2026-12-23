## Frost Orchard · grow a winter harvest

Initial state {"turn":0,"beds":[1,0,2],"water":4,"fruit":0,"status":"live"}. Each bed has growth 0 through 3. Pick a bed with west, center or east to water it. Requires one water, spends one and adds 2 growth there, capped at 3. Or use rain to restore 2 water, capped at 5. Rain is always legal during play.

Increment turn. First, if the new turn is even, add 1 growth to all beds already at least 1, capped at 3. Then harvest all beds at 3 simultaneously. Gain 2 fruit per harvested bed, reset those beds to 0. Finally on turns divisible by 3 frost reduces each bed by 1 to a minimum of zero. At 13 or more fruit win, otherwise lose after turn 9. Status is live, won or lost.
