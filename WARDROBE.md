# Wardrobe: Lulu's family

The faces, hair and body shapes never change. Lulu ALWAYS wears her green knitted frog hat (two round frog eyes, pink
cheeks, cream brim, two green pom-pom ear flaps). Only the clothes change.

**Rule: every new video uses an outfit the character did not wear in the previous video**, so the family stays fresh.
Inside one video a character keeps one outfit (the viewer must recognise them from scene to scene).

| Character | Outfit A (drinks videos, winter edition) | Outfit B (desserts video) | Outfit C (home, dumpling video) | Outfit D (Chinese, dumpling video) |
|---|---|---|---|---|
| Lulu | `1-lulu_sheet.jpg`: cream sweater with brown dots, blue jeans, white sneakers | `o1-lulu_dessert.jpg`: rust-orange cable-knit sweater, cream pinafore apron with a brown heart pocket, caramel corduroy trousers, white sneakers | (wears A) | `c1-lulu_china.jpg`: red silk padded jacket, cream mandarin collar and fluffy trim, gold frog-knot buttons, gold cloud embroidery, cream silk trousers, red cloth shoes; same frog hat |
| Um Lulu | `2-mom_sheet.jpg`, `2b-mom_single.jpg`: cream belted shirt dress, tan knee-high boots | `o2-mom_dessert.jpg`: dusty-rose knitted sweater dress, thin cream belt, cream knitted scarf, cream knee-high boots, small gold earrings | (wears A) | `c2-mom_china.jpg`: ivory silk qipao with red plum-blossom embroidery, red piping and frog knots, cream low heels, gold earrings, gold hairpin with a red tassel |
| Abu Lulu | `3-dad_sheet.jpg`: olive-grey shirt, black vest, black trousers, wristwatch on the left wrist | `o3-dad_dessert.jpg`: chocolate-brown turtleneck, open camel blazer, light beige chinos, brown shoes, black wristwatch on the left wrist | `h3-dad_home.jpg`: oatmeal cable-knit sweater over a sky-blue collared shirt, light stone-grey trousers, tan suede shoes, black watch | `c3-dad_china.jpg`: golden-beige silk Tang jacket with mandarin collar and frog knots, cream trousers, light brown cloth shoes, black watch |
| Teta (grandmother, new in the desserts video) | (none yet) | `o4-teta.jpg`: silver-grey low bun, round gold glasses, cream cardigan, long rust-brown dress, cream baker's apron, brown shoes | `h4-teta_home.jpg`: lavender cardigan, cream blouse, long light beige skirt, cream shoes | `c4-teta_china.jpg`: rust-red silk jacket with gold peony embroidery, long cream pleated skirt, cream cloth shoes |
| Chef Bao (panda, new in the dumpling video) | | | | `p1-bao_panda.jpg`: round cute panda, big brown eyes, charcoal-grey (not black) dark fur so it shows on the screen; cream-white Chinese chef jacket with red mandarin collar, red frog knots and red cuffs, white chef's toque with a red band, cream trousers |

## Which outfit was used where

| Video | Outfit |
|---|---|
| Drinks hologram, Lulu clips, winter / snow edition, Abu Lulu protein clips | A |
| Desserts hologram with the family (December 2026) | B (and Teta B) |
| Dumpling hologram «لقمة وحدة… وتسافر للصين» (December 2026) | before the first taste: Lulu and Um Lulu A, Abu Lulu and Teta C; after the magic: D for everyone; Chef Bao |

## Making the next outfit (E, F, ...)

1. Start from the character's outfit A sheet (Teta: `o4-teta.jpg`), never from a portrait alone: the full sheet keeps the face.
2. fal image edit `fal-ai/nano-banana/edit` (about $0.04 an image), `image_urls` = that sheet, 2 images, aspect 2:3, prompt:
   "Show <name> from the image with exactly the same face, hair, body proportions [and EXACTLY the same frog hat]. Change
   ONLY the clothes to: ... One single full-body front view, plain light grey background, same 3D animated film style."
3. Pick the image whose face is closest to the sheet. Build the reference: full body on the left, face close-up on the
   right, same grey background (1672x1248). Name it `o<N>-<name>_<theme>.jpg`, push, add a row above.
4. An outfit change inside one video (like the dumpling magic) is made in the edit: a gold flash between a "before" clip and an "after" clip. Never ask the video model to morph the clothes: faces and the frog hat get damaged.
5. Clothes for the hologram screen: light and warm colours. Black or very dark clothes disappear on the black screen.
