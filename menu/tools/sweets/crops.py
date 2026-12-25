"""قص كل قطعة من صورتها الجديدة بقياس عمل ثابت"""
from PIL import Image,ImageDraw,ImageFont
import os;E=os.path.join(os.environ['SWEETS_WORK'],'');R=E+'photos/'
B={'matilda_cake':('matilda_cake',(330,760,1280,1980)),'chocolate_cake':('chocolate_cake',(220,680,1400,2040)),'blueberry_cake':('blueberry_cake',(230,510,1450,1980)),'lazy_cake':('lazy_cake',(200,770,1520,1900)),
'london_cake':('london',(90,130,1510,1230)),'cheesecake_pistachio':('cheesecake_pistachio:2',(410,370,1610,1550)),'cheesecake_chocolate':('cheesecake_chocolate',(110,280,1710,1630)),'cheesecake_lotus':('cheesecake_lotus',(430,590,1500,1450)),
'layer_chocolate':('layer_chocolate',(230,190,2230,1580)),'layer_pistachio':('layer_pistachio',(200,140,2340,1640)),'layer_cloud':('layer_cloud',(190,160,2330,1640)),'layer_lotus':('layer_lotus:2',(230,180,2240,1580)),
'pizza_cookie':('pizza',(190,310,2290,1450)),'san_sebastian':('san',(230,180,1490,1170)),'chinese_cake':('chinese_g:2',(420,520,1690,1530)),
'cookie_ny':('cookies:2',(155,280,955,1080)),'cookie_red':('cookies:2',(1164,275,1964,1075)),'cookie_double':('cookies:2',(2193,275,2993,1075))}
if __name__=='__main__':
    for n,(f,b) in B.items():
        a=Image.open(R+f+'.png').convert('RGB').crop(b);a.save(E+f'crop/{n}.png');w=940;g=a.resize((w,round(a.height*w/a.width)),1);d=ImageDraw.Draw(g);ft=ImageFont.load_default(13)
        for k in range(0,w,50): d.line([(k,0),(k,g.height)],fill=(0,140,255) if k%100==0 else (120,200,255));k%100==0 and d.text((k+2,1),str(k),fill=(0,0,200),font=ft)
        for k in range(0,g.height,50): d.line([(0,k),(w,k)],fill=(0,140,255) if k%100==0 else (120,200,255));k%100==0 and d.text((1,k+1),str(k),fill=(0,0,200),font=ft)
        g.save(E+f'grid/{n}.jpg',quality=92);print(n,a.size,g.size)
    def pair(a,b,o):
        A=[Image.open(E+f'grid/{x}.jpg') for x in (a,b)];W=Image.new('RGB',(1890,max(i.height for i in A)),'white');W.paste(A[0],(0,0));W.paste(A[1],(950,0));W.save(E+o,quality=92)
    pair('matilda_cake','chocolate_cake','g1.jpg');pair('blueberry_cake','lazy_cake','g2.jpg');pair('london_cake','san_sebastian','g3.jpg');pair('cheesecake_pistachio','cheesecake_chocolate','g4.jpg');pair('cheesecake_lotus','pizza_cookie','g5.jpg');pair('layer_chocolate','layer_pistachio','g6.jpg');pair('layer_cloud','layer_lotus','g7.jpg');pair('chinese_cake','cookie_red','g8.jpg')
