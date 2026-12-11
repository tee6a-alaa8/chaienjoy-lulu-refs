# chaienjoy-lulu-refs

Reference images for the CHA i ENJOY 3D character clips (Lulu's family) and for the real menu items they hold or eat.
Served raw from this branch so the video model can read them:
`https://raw.githubusercontent.com/tee6a-alaa8/chaienjoy-lulu-refs/claude/lulu-refs/<file>`

- Characters and outfits: see [WARDROBE.md](WARDROBE.md) and `wardrobe.jpg`.
- Drinks (cups): `4-` to `10-`.
- Desserts: `11-` to `20-` (`12b-` is the cheesecake trio padded to an aspect ratio the video model accepts, at most 2.5).
- Portraits for image tools that take one face: `p1-` Lulu, `p2-` Um Lulu, `p3-` Abu Lulu.
- Dumplings: `21-` bowl, `21b-` bowl with lid, `22-` kraft bag, `23-sticker_food.jpg` the real «CHA i ENJOY Food» sticker (from a close-up photo, straightened to a circle). AI clips draw this sticker with wrong letters: track the real one onto the bag or lid afterwards (`sticker/track.py` + `sticker/replace.py` in the dumpling project).
