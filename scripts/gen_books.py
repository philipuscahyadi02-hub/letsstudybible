# Generates supabase/seed_books.sql: 66 books with TB and KJV names, chapter counts and search aliases.
OSIS="Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()
TB="Kejadian|Keluaran|Imamat|Bilangan|Ulangan|Yosua|Hakim-hakim|Rut|1 Samuel|2 Samuel|1 Raja-raja|2 Raja-raja|1 Tawarikh|2 Tawarikh|Ezra|Nehemia|Ester|Ayub|Mazmur|Amsal|Pengkhotbah|Kidung Agung|Yesaya|Yeremia|Ratapan|Yehezkiel|Daniel|Hosea|Yoel|Amos|Obaja|Yunus|Mikha|Nahum|Habakuk|Zefanya|Hagai|Zakharia|Maleakhi|Matius|Markus|Lukas|Yohanes|Kisah Para Rasul|Roma|1 Korintus|2 Korintus|Galatia|Efesus|Filipi|Kolose|1 Tesalonika|2 Tesalonika|1 Timotius|2 Timotius|Titus|Filemon|Ibrani|Yakobus|1 Petrus|2 Petrus|1 Yohanes|2 Yohanes|3 Yohanes|Yudas|Wahyu".split("|")
KJV="Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation".split("|")
LAI="Kej Kel Im Bil Ul Yos Hak Rut 1Sam 2Sam 1Raj 2Raj 1Taw 2Taw Ezr Neh Est Ayb Mzm Ams Pkh Kid Yes Yer Rat Yeh Dan Hos Yl Am Ob Yun Mi Nah Hab Zef Hag Za Mal Mat Mrk Luk Yoh Kis Rm 1Kor 2Kor Gal Ef Flp Kol 1Tes 2Tes 1Tim 2Tim Tit Flm Ibr Yak 1Ptr 2Ptr 1Yoh 2Yoh 3Yoh Yud Why".split()
CH=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22]
assert len(OSIS)==len(TB)==len(KJV)==len(LAI)==len(CH)==66
q=lambda s:"'"+s.replace("'","''")+"'"
rows=[]
for i in range(66):
    al=sorted({a.lower() for a in [TB[i],KJV[i],LAI[i],OSIS[i],TB[i].replace(' ',''),KJV[i].replace(' ',''),LAI[i].replace(' ','')]})
    rows.append(f"({q(OSIS[i])},{i+1},{q(TB[i])},{q(KJV[i])},array[{','.join(q(a) for a in al)}],{q('OT' if i<39 else 'NT')},{CH[i]})")
sql="insert into public.books (code, ord, name_tb, name_kjv, aliases, testament, chapter_count) values\n"+",\n".join(rows)+"\non conflict (code) do update set name_tb = excluded.name_tb, name_kjv = excluded.name_kjv, aliases = excluded.aliases, chapter_count = excluded.chapter_count;\n"
open('supabase/seed_books.sql','w').write(sql)
print(sum(CH))
