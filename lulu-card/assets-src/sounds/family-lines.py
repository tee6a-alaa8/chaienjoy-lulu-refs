import json
C=[('noor','Sarah',13,[('calm, warm','هَلَا وْمِيَّة هَلَا!','هلا ومية هلا!'),0,('impressed','ذُوق! عَاشَت الأَيَادِي!','ذوق! عاشت الأيادي!'),('happy','أَلِف مَبْرُوك!','ألف مبروك!')]),
('lin','Laura',17,[('playful','هَلَا! شَكُو مَاكُو؟','هلا! شكو ماكو؟'),0,('excited','حِلُو هْوَايَة!','حلو هواي!'),('excited','مَبْرُوك! فَرَّحْتُونَا!','مبروك! فرحتونا!')]),
('mom','Matilda',21,[('tender, motherly','هَلَا يُمَّه!','هلا يمه!'),0,('tender, proud','عَاشَت الأَيَادِي يُمَّه!','عاشت الأيادي يمه!'),('warm, happy','أَلِف مَبْرُوك يُمَّه!','ألف مبروك يمه!')]),
('mimi','Charlotte',25,[('cheerful','هَلَا بِالحِلْوِين!','هلا بالحلوين!'),0,('delighted','هَاي تْخَبُّل!','هاي تخبل!'),('excited','مَبْرُوك! أَحْلَى لَحْظَة!','مبروك! أحلى لحظة!')]),
('teta','Lily',29,[('elderly grandmother, warm','هَلَا بِحَبَايِب تِيتَا!','هلا بحبايب تيتا!'),0,('elderly grandmother, tender','عَاشَت الأَيَادِي!','عاشت الأيادي!'),('elderly grandmother, happy','أَلِف مَبْرُوك حَبَايْبِي!','ألف مبروك حبايبي!')]),
('dad','Brian',33,[('warm, welcoming','هَلَا بِالغَوَالِي! نَوَّرْتُونَا!','هلا بالغوالي! نورتونا!'),0,('impressed','شُغُل مْرَتَّب!','شغل مرتب!'),('happy','أَلِف مَبْرُوك!','ألف مبروك!')]),
('leo','Liam',37,[('energetic','يَلَّا يَا أَبْطَال!','يلا يا أبطال!'),0,('excited','قَوِيَّة هَاي!','قوية هاي!'),('shouting with joy','فُزْنَا!','فزنا!')]),
('zain','Chris',41,[('relaxed, friendly','هَلَا وَالله!','هلا والله!'),0,('cool, impressed','شُغُل نِظِيف!','شغل نظيف!'),('happy','مَبْرُوك! تِسْتَاهْلُون!','مبروك! تستاهلون!')]),
('bao','Charlie',45,[('jolly','أَهْلًا بِمَطْبَخِي!','أهلاً بمطبخي!'),0,('proud','هَذَا شُغُل شِيفَات!','هذا شغل شيفات!'),('jolly','مَبْرُوك يَا شِيف!','مبروك يا شيف!')]),
('jiddo','Bill',49,[('elderly grandfather, warm','هَلَا بِالأَحْبَاب!','هلا بالأحباب!'),0,('elderly grandfather, calm','عَلَى مَهِلْكُم! تَمَام!','على مهلكم! تمام!'),('elderly grandfather, proud','أَلِف مَبْرُوك يَا أَوْلَادِي!','ألف مبروك يا أولادي!')])]
L={'noor':'soft','lin':'light','mom':'warm','mimi':'cheerful','teta':'elderly, gentle','dad':'warm deep','leo':'excited','zain':'light','bao':'loud jolly','jiddo':'elderly, quiet'}
j=[];T={}
for k,v,n0,ls in C:
    for d,x in enumerate(ls):
        n=n0+d
        for t in 'pq':
            tx=(f'[{L[k]} laugh] '+('هههه!' if t=='p' else 'هاهاها!')) if x==0 else f'[Iraqi Arabic accent] [{x[0]}] {x[1] if t=="p" else x[2]}'
            m=f'F{n}{t}'; json.dump({"text":tx,"voice":v,"stability":0.5,"language_code":"ar"},open(f'in/{m}.json','w'),ensure_ascii=False); j.append(m)
        T[n]=[k,'ضحكة' if x==0 else x[2]]
json.dump(T,open('fam.json','w'),ensure_ascii=False); open('jf.txt','w').write('\n'.join(j)+'\n'); print(len(j))
