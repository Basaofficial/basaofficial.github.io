// #Bash igre – rječnik za "Crtaj & pogađaj" (bosanski jezik, ijekavica)
// Riječi su lagane za nacrtati, svakodnevne, kako se priča po Bosni i Hercegovini.
// Svaka riječ smije biti samo u JEDNOJ kategoriji (duplikati se automatski izbacuju na dnu fajla).
const WORD_CATS={
 stvari:'📱 Stvari',hrana:'🍽️ Hrana i piće',bosna:'🇧🇦 Bosanski štih',grad:'🏙️ Grad',zivotinje:'🐾 Životinje',
 radnje:'🏃 Radnje',priroda:'🌳 Priroda',fora:'😎 Raja i fora'
};
const WORDS={
stvari:['mobitel','punjač','slušalice','laptop','televizor','daljinski','džojstik','naočale','sunčane naočale','sat','ključ','novčanik','ranac','torba','kišobran',
 'patike','majica','trenerka','kapa','šal','jakna','čarape','papuče','pidžama','jastuk','deka','krevet','kauč','stolica','sto','lampa',
 'ogledalo','četkica za zube','pasta za zube','peškir','fen','pegla','frižider','šporet','veš-mašina','usisivač','tava','lonac','šolja','čaša','flaša','viljuška','nož','kašika',
 'tanjir','makaze','olovka','gumica','sveska','knjiga','lopta','bicikl','romobil','auto','motor','avion','helikopter','brod','kamion','traktor','svijeća','balon',
 'poklon','kamera','fotoaparat','zvučnik','mikrofon','gitara','bubanj','violina','kofer','pasoš','kutija','kanta','metla','četka','češalj','sapun','kada','wc šolja',
 'prozor','vrata','stepenice','merdevine','čekić','ekser','šrafciger','klješta','bušilica','baterija','sijalica','utičnica','produžni kabl','tepih','zavjesa','vješalica','budilnik','novine',
 'kravata','haljina','suknja','farmerke','čizme','rukavice','prsten','ogrlica','kruna','sidro','katanac','kompas','lupa','teleskop','robot','raketa','dron'],
hrana:['ćevapi','somun','burek','sirnica','zeljanica','krompiruša','kafa','čaj','sok','pivo','voda','sladoled','pizza','hamburger',
 'pomfrit','sendvič','kroasan','jogurt','kifla','hljeb','jaje','sir','banana','jabuka','kruška','šljiva','trešnja','lubenica','dinja','grožđe','jagoda','ananas',
 'limun','narandža','mandarina','kokice','čips','čokolada','torta','palačinke','krofna','lizalica','kolač','sarma','grah','čorba','pileći batak',
 'kobasica','špageti','riža','salata','paradajz','krastavac','paprika','luk','bijeli luk','mrkva','krompir','kukuruz','pečurke','med','kečap','majoneza',
 'žvaka','bombona','keks','kokta','limunada','mlijeko','kajmak','ajvar','pljeskavica','roštilj','pečena piletina','riblji štapići','popečci','omlet','kiseli kupus'],
bosna:['džezva','fildžan','ibrik','sahan','tepsija','ćilim','sećija','minder','mangala','fes','dimije','opanci','šargija','saz','harmonika',
 'Stari most','sebilj','česma','minaret','džamija','avlija','čaršija','golubovi na Baščaršiji','ćuprija','kamena kuća','drvena kapija',
 'baklava','tufahija','hurmašice','tulumba','ružice','lokum','halva','kadaif','pekmez','ćufte','sudžuk','suho meso','japrak','dolma','klepe','uštipci','pita od jabuka',
 'begova čorba','bosanski lonac','sevdah','sofra','bajram','iftar','kahva na sećiji','komšija na kafi','nana i dedo','teferič','vašar','ramazanska pita',
 'kosidba','plast sijena','štala','kokošinjac','šljivik','rakijski kotao','drvarnica','bunar','vodenica','splav na Uni','rafting','kajak'],
grad:['tramvaj','autobus','taksi','semafor','parking','most','zgrada','neboder','lift','balkon','crkva','pijaca','pekara','kafić',
 'trafika','benzinska pumpa','apoteka','bolnica','škola','park','klupa','fontana','ulica','kanta za smeće','bankomat','kino','teretana',
 'stadion','aerodrom','žičara','tržni centar','pošta','policija','hitna pomoć','vatrogasci','kafana','hotel','restoran','frizer','prodavnica','kasa','korpa',
 'igralište','tobogan','ljuljačka','garaža','krov','dimnjak','antena','ograda','tunel','autoput','autobuska stanica','voz','biciklistička staza','grafit','ulična lampa',
 'kružni tok','saobraćajni znak','pješački prelaz','gradilište','kran','bager','zoološki vrt','muzej','biblioteka','toranj sa satom'],
zivotinje:['pas','mačka','krava','konj','ovca','koza','svinja','kokoš','pijetao','pile','patka','guska','ćurka','zec','miš','riba','ptica','golub','sova','orao','roda','lasta','medvjed',
 'vuk','lisica','jež','zmija','žaba','kornjača','puž','pčela','osa','leptir','mrav','pauk','komarac','muha','lav','tigar','slon','žirafa','zebra','majmun',
 'krokodil','ajkula','delfin','hobotnica','meduza','pingvin','papagaj','kamila','panda','kit','rak','bubamara','vjeverica','magarac','labud','dinosaurus','jelen','divlja svinja','šišmiš','klokan','koala','nosorog','ovan','jaganjac','pastrmka','som'],
radnje:['spavati','jesti','piti','trčati','plivati','plesati','pjevati','plakati','smijati se','voziti','letjeti','kuhati','čitati','pisati',
 'crtati','pecati','skakati','slikati se','zijevati','kihati','grliti','ljubiti','mahati','tuširati se','brijati se','gledati televiziju','telefonirati',
 'igrati fudbal','igrati košarku','penjati se','vikati','šaptati','hodati','sjediti','padati','gurati','vući','bacati','hvatati','kopati','sanjati',
 'kositi travu','cijepati drva','prati suđe','peglati','usisavati','sušiti kosu','vezati pertle','pakovati kofer','zalijevati cvijeće','šetati psa','klizati se','sankati se','skijati'],
priroda:['sunce','mjesec','zvijezda','oblak','kiša','snijeg','snjegović','munja','duga','vjetar','drvo','cvijet','ruža','tulipan','suncokret','trava','list',
 'planina','rijeka','more','plaža','val','otok','vulkan','vatra','kamen','pećina','šuma','jezero','vodopad','pustinja','kaktus',
 'palma','jabuka na grani','gljiva','led','magla','zalazak sunca','pahulja','školjka','pijesak','zemlja','livada','potok','brdo','jela','bor','hrast','kesten','žir','grm','djetelina sa četiri lista','ledenica'],
fora:['raja','žurka','đir','komšija','nana','dedo','svekrva','punica','mladenci','svadba','navijač','baklja','derbi','gol','selfi','lajk','wifi','lova','kusur','tiket','kladionica',
 'golf dvojka','mercedes','gastarbajter','vikendica','kafa s rajom','ćevabdžinica','buregdžinica','pivo na balkonu','trenerka i papuče','gužva','fudbal na livadi',
 'sijelo','tavla','remi','šah','kockica','ljetovanje','more u Neumu','auto pun stvari','mama zove','ispit','fakultet','plata','penzija','posao','šef',
 'red u banci','kašnjenje autobusa','nestalo struje','prazan frižider','komšijina mačka','rođendanska torta','matura','vozački ispit','ljubavno pismo','pokvaren lift','dugi ponedjeljak']
};
// sigurnost: makni duplikate i prazne riječi (riječ ostaje u prvoj kategoriji u kojoj se pojavi)
(()=>{const seen=new Set();for(const k of Object.keys(WORDS)){WORDS[k]=WORDS[k].map(w=>String(w).trim()).filter(w=>{const n=w.toLowerCase();if(!n||seen.has(n))return false;seen.add(n);return true})}})();
