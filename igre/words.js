// #Bash igre – rječnik za "Crtaj & pogađaj" (v3 · urbani rječnik, bosanski, ijekavica)
// Samo urbane riječi – grad, ulica, stan, tech, street food, stil, izlazak, sport, auti i sleng.
// PRAVILO: svaka riječ ima najviše DVIJE riječi i lagana je za nacrtati. Bez crtica (veš mašina, ne veš-mašina).
// Svaka riječ smije biti samo u JEDNOJ kategoriji (duplikati i predugi pojmovi se automatski izbacuju na dnu fajla).
const WORD_CATS={
 ulica:'🏙️ Ulica i grad',stan:'🏢 Stan i zgrada',tech:'📱 Tech i mreže',hrana:'🍔 Street food i kafa',stil:'👟 Stil i moda',
 noc:'🎧 Izlazak i muzika',sport:'⚽ Sport i teretana',auto:'🚗 Auti i prevoz',sleng:'😎 Raja i sleng'
};
const WORDS={
ulica:['semafor','tramvaj','autobus','taksi','metro','neboder','zgrada','grafit','sprej','mural','skejt park','klupa','fontana','kafić','pekara','trafika',
 'kiosk','bankomat','apoteka','benzinska pumpa','parking','rampa','pješački prelaz','kružni tok','saobraćajni znak','ulična lampa','kontejner','tržni centar',
 'kino','stadion','aerodrom','žičara','gradilište','kran','bager','pijaca','food truck','hostel','hotel','rooftop bar','terasa','podzemni prolaz','nadvožnjak',
 'tunel','most','autoput','naplatna kućica','policija','hitna pomoć','vatrogasci','berbernica','tattoo salon','kladionica','mjenjačnica','drive in',
 'autobuska stanica','peron','biciklistička staza','gradski bicikl','hidrant','šaht','sirena','video nadzor','bilbord','neonska reklama','saobraćajna gužva',
 'park','igralište','tobogan','ljuljačka','zoo vrt','muzej','biblioteka','toranj','stari grad','pothodnik','poštansko sanduče','telefonska govornica','kafana','pošta','restoran','frizer','bolnica','škola','garaža','kasa','prodavnica','supermarket'],
stan:['stan','garsonjera','balkon','lift','interfon','zvono','ključ','katanac','trezor','alarm','kauč','televizor','daljinski','klima','radijator','bojler',
 'veš mašina','sudomašina','frižider','mikrovalna','toster','espresso aparat','usisivač','robot usisivač','tuš kabina','kada','ogledalo','lampa','led traka',
 'sobna biljka','kaktus','akvarij','mačka','pas','papagaj','stepenice','podrum','tavan','selidba','kartonska kutija','radni sto','gejmerska stolica','krevet',
 'jastuk','pidžama','papuče','budilnik','dostava','paket','kurir','zavjesa','tepih','vješalica','pegla','fen','peškir','tuš','prozor','vrata','utičnica',
 'produžni kabl','sijalica','kanta','metla','mop','sušilica','ormar','polica','komoda','fotelja','viseća mreža','stolna lampa','dimnjak','antena','satelitska antena','krov'],
tech:['mobitel','punjač','power bank','slušalice','bežične slušalice','laptop','tablet','pametni sat','selfie štap','dron','konzola','džojstik','VR naočale',
 'wifi','ruter','lozinka','QR kod','emoji','lajk','selfi','story','livestream','podcast','mikrofon','ring light','gejmer','tastatura','miš','monitor',
 'hard disk','USB','kabl','prazna baterija','aplikacija','notifikacija','poruka','glasovna poruka','video poziv','grupni chat','screenshot','hešteg',
 'influenser','jutjuber','tiktoker','streamer','haker','virus','robot','čip','satelit','GPS','navigacija','bluetooth zvučnik','smart TV','printer',
 'fotoaparat','kamera','web kamera','memorijska kartica','SIM kartica','pin kod','otisak prsta','face ID','oblak','download','upload','loading',
 'error','reset','gaming PC','procesor','ventilator','zoom poziv','online kupovina','korpa','tamni mod','avionski režim'],
hrana:['ćevapi','burek','pizza','parče pizze','hamburger','cheeseburger','pomfrit','hot dog','kebab','tortilja','sendvič','sushi','nudle','tacos','kroasan',
 'krofna','kokice','nachos','čips','energetsko piće','espresso','kapućino','makijato','ledena kafa','frape','smoothie','milkshake','limunada','koktel','pivo',
 'bubble tea','sladoled','kornet','palačinke','vafl','brownie','čizkejk','mafin','proteinska pločica','žvaka','lizalica','kečap','majoneza','pljeskavica',
 'roštilj','pileća krilca','pohovana piletina','kutija pizze','dostavljač','somun','buregdžinica','ćevabdžinica','doručak','brunch','avokado tost','omlet',
 'jaje','kafa','čaj','sok','gazirani sok','voda','flašica vode','torta','čokolada','bombona','salata','tost','kifla','pita','sarma','grah','ramen',
 'gyros','pečenje','kobasica','mlijeko','jogurt','sir','kajmak','ajvar','kokta','šlag','karamel','plazma keks','nutela','banana','lubenica','jagoda','ananas','limun'],
stil:['patike','trenerka','duks','hudi','kačket','kapa','bucket šešir','sunčane naočale','farmerke','pocijepane farmerke','kožna jakna','perjana jakna','ranac',
 'torbica','pederuša','lančić','zlatni lanac','minđuše','pirsing','tetovaža','fade frizura','brada','brkovi','nokti','šminka','ruž','parfem','ručni sat','kaiš',
 'čarape','japanke','štikle','čizme','kravata','odijelo','haljina','mini suknja','crop top','kupaći','bikini','kabanica','šal','rukavice','dredovi','konjski rep',
 'punđa','frizura','pegla za kosu','šoping kesa','kabina','rasprodaja','lažnjak','majica','košulja','prsluk','bermude','kombinezon','pidžama party','kofer',
 'kišobran','naočale','prsten','narukvica','broš','mašna','leptir mašna','bejzbol jakna','teksas jakna','vjenčanica','stilista','modna pista','maneken','modni blog'],
noc:['žurka','klub','DJ','didžej pult','zvučnik','bina','koncert','festival','reflektor','disko kugla','laser','dim mašina','plesni podij','šank','konobar',
 'barmen','šot','flaša','čaša','VIP lož','izbacivač','ulaznica','narukvica festivala','gitara','električna gitara','bubanj','bubnjar','reper','pjevačica',
 'karaoke','plejlista','gramofon','ploča','kafana','splav','rođendan','balon','konfete','taksi kući','mamurluk','afterparty','noćni autobus','ples',
 'breakdance','rejv','maturska noć','vatromet','svijeće','torta iznenađenja','mikseta','harmonika','violina','klavir','saksofon','mikrofon stalak',
 'bend','fanovi','autogram','selfi bina','gužva','garderoba','kolo','svadba','mladenci','buket','tamburica','lampioni'],
sport:['fudbal','lopta','gol','golman','penal','crveni karton','žuti karton','sudija','zviždaljka','navijač','baklja','navijački šal','dres','derbi','košarka',
 'koš','zakucavanje','trojka','teretana','bučice','tegovi','benč','traka','trčanje','maraton','biciklista','skejtbord','rolere','BMX','parkur','boks','MMA',
 'ring','pikado','bilijar','stoni tenis','padel','reket','odbojka','plivanje','bazen','fitnes','joga','sklekovi','trbušnjaci','čučnjevi','proteini','šejker',
 'pehar','medalja','VAR','ofsajd','korner','slobodnjak','tribina','tiket','golgeter','penal serija','klizanje','snoubord','skijanje','planinarenje',
 'kampovanje','surfanje','ronjenje','kajak','rafting','paraglajding','golf','kuglanje','streljaštvo','štoperica','start linija','cilj','podij','zagrijavanje','istezanje','trener'],
auto:['auto','golf dvojka','mercedes','kabriolet','džip','kombi','kamion','motor','skuter','vespa','romobil','električni romobil','bicikl','drift','spojler',
 'felge','auspuh','turbo','volan','mjenjač','gas','kočnica','pojas','airbag','rezervoar','registracija','tablice','saobraćajac','radar','kazna','pauk',
 'parking karta','šlep služba','šleper','autopraonica','servis','mehaničar','dizalica','guma','probušena guma','zimske gume','lanci','dashcam','migavac',
 'truba','autostoper','karavan','limuzina','vozačka','auto škola','električni auto','punjač auta','avion','helikopter','trajekt','jahta','gliser','voz',
 'brzi voz','bus kartica','mali kofer','pasoš','granica','carina','kolona','benzin','dizel','sportski auto','oldtajmer','policijski auto','kamper','prikolica','retrovizor','brisači'],
sleng:['raja','buraz','frend','ekipa','frajer','šmeker','mangup','cura','dečko','bivša','simpatija','lova','keš','kinta','kusur','plata','kredit','kirija',
 'cimer','cimerka','gazda','šef','komšija','gastarbajter','dijaspora','đir','fora','spika','muvanje','krindž','hejter','fejk profil','trač','tračara',
 'ispit','faks','indeks','kolokvij','student','stipendija','studentski dom','menza','puškica','keva','ćale','minus','dugi vikend','ponedjeljak','petak',
 'kafenisanje','pokvaren lift','nestalo struje','prazan frižider','mama zove','posao','prekovremeni','godišnji odmor','penzija',
 'zaključan telefon','seen poruka','blokiran broj','ljubomora','prva plata','vozački ispit','matura','šalter','red čekanja','pečat','fotokopija',
 'potvrda','ljetovanje','more','plaža','suncobran','ležaljka','apartman','sunčanje','hladovina','ljetni đir']
};
// sigurnost: makni duplikate, prazne riječi i sve što ima više od dvije riječi ili crticu (riječ ostaje u prvoj kategoriji u kojoj se pojavi)
(()=>{const seen=new Set();for(const k of Object.keys(WORDS)){WORDS[k]=WORDS[k].map(w=>String(w).trim().replace(/\s+/g,' ')).filter(w=>{const n=w.toLowerCase();if(!n||seen.has(n)||n.split(' ').length>2||n.includes('-'))return false;seen.add(n);return true})}})();
