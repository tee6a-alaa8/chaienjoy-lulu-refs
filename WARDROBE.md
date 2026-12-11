# Wardrobe: Lulu's family

The faces, hair and body shapes never change. Lulu ALWAYS wears her green knitted frog hat (two round frog eyes, pink
cheeks, cream brim, two green pom-pom ear flaps). Only the clothes change.

**Rule: every new video uses an outfit the character did not wear in the previous video**, so the family stays fresh.
Inside one video a character keeps one outfit (the viewer must recognise them from scene to scene).

| Character | Outfit A (drinks videos, winter edition) | Outfit B (desserts video) |
|---|---|---|
| Lulu | `1-lulu_sheet.jpg`: cream sweater with brown dots, blue jeans, white sneakers | `o1-lulu_dessert.jpg`: rust-orange cable-knit sweater, cream pinafore apron with a brown heart pocket, caramel corduroy trousers, white sneakers |
| Um Lulu | `2-mom_sheet.jpg`, `2b-mom_single.jpg`: cream belted shirt dress, tan knee-high boots | `o2-mom_dessert.jpg`: dusty-rose knitted sweater dress, thin cream belt, cream knitted scarf, cream knee-high boots, small gold earrings |
| Abu Lulu | `3-dad_sheet.jpg`: olive-grey shirt, black vest, black trousers, wristwatch on the left wrist | `o3-dad_dessert.jpg`: chocolate-brown turtleneck, open camel blazer, light beige chinos, brown shoes, black wristwatch on the left wrist |
| Teta (grandmother, new in the desserts video) | (none yet) | `o4-teta.jpg`: silver-grey low bun, round gold glasses, cream cardigan, long rust-brown dress, cream baker's apron, brown shoes |

## Which outfit was used where

| Video | Outfit |
|---|---|
| Drinks hologram, Lulu clips, winter / snow edition, Abu Lulu protein clips | A |
| Desserts hologram with the family (December 2026) | B (and Teta B) |

## Making the next outfit (C, D, ...)

1. Start from the character's outfit A sheet (Teta: `o4-teta.jpg`), never from a portrait alone: the full sheet keeps the face.
2. fal image edit `fal-ai/nano-banana/edit` (about $0.04 an image), `image_urls` = that sheet, 2 images, aspect 2:3, prompt:
   "Show <name> from the image with exactly the same face, hair, body proportions [and EXACTLY the same frog hat]. Change
   ONLY the clothes to: ... One single full-body front view, plain light grey background, same 3D animated film style."
3. Pick the image whose face is closest to the sheet. Build the reference: full body on the left, face close-up on the
   right, same grey background (1672x1248). Name it `o<N>-<name>_<theme>.jpg`, push, add a row above.
4. Clothes for the hologram screen: light and warm colours. Black or very dark clothes disappear on the black screen.
