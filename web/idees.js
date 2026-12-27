// Albums marquants à découvrir, par genre de l'appli. Une ligne : artiste | titre | année de première sortie.
window.IDEES = Object.entries({
'Hip-hop': `Nas|Illmatic|1994
Wu-Tang Clan|Enter the Wu-Tang (36 Chambers)|1993
Dr. Dre|2001|1999
A Tribe Called Quest|The Low End Theory|1991
The Notorious B.I.G.|Ready to Die|1994
2Pac|All Eyez on Me|1996
OutKast|Aquemini|1998
Lauryn Hill|The Miseducation of Lauryn Hill|1998
Madvillain|Madvillainy|2004
Kanye West|The College Dropout|2004
Kendrick Lamar|good kid, m.A.A.d city|2012
Kendrick Lamar|To Pimp a Butterfly|2015
Travis Scott|ASTROWORLD|2018
Mac Miller|Swimming|2018
Tyler, the Creator|IGOR|2019
XXXTENTACION|17|2017
Lil Peep|Come Over When You're Sober, Pt. 1|2017
Kid Cudi|Man on the Moon: The End of Day|2009
Future|DS2|2015
IAM|L'école du micro d'argent|1997
Suprême NTM|Paris sous les bombes|1995
MC Solaar|Prose combat|1994
Oxmo Puccino|Opéra Puccino|1998
PNL|Deux frères|2019
Damso|Ipséité|2017`,
'Rock': `Pink Floyd|The Dark Side of the Moon|1973
Led Zeppelin|Led Zeppelin IV|1971
The Beatles|Abbey Road|1969
Fleetwood Mac|Rumours|1977
David Bowie|The Rise and Fall of Ziggy Stardust and the Spiders From Mars|1972
The Velvet Underground & Nico|The Velvet Underground & Nico|1967
Nirvana|Nevermind|1991
Radiohead|OK Computer|1997
Radiohead|In Rainbows|2007
Arctic Monkeys|AM|2013
The Strokes|Is This It|2001
Joy Division|Unknown Pleasures|1979
The Cure|Disintegration|1989
My Bloody Valentine|Loveless|1991
Tame Impala|Currents|2015
Queens of the Stone Age|Songs for the Deaf|2002
The Doors|The Doors|1967
Jimi Hendrix|Electric Ladyland|1968
Noir Désir|Des visages des figures|2001
Téléphone|Dure limite|1982`,
'Metal': `Black Sabbath|Paranoid|1970
Metallica|Master of Puppets|1986
Metallica|Ride the Lightning|1984
Iron Maiden|The Number of the Beast|1982
Slayer|Reign in Blood|1986
Megadeth|Rust in Peace|1990
Pantera|Vulgar Display of Power|1992
System of a Down|Toxicity|2001
System of a Down|System of a Down|1998
Deftones|White Pony|2000
Korn|Korn|1994
Slipknot|Iowa|2001
Rammstein|Mutter|2001
Tool|Lateralus|2001
Opeth|Blackwater Park|2001
Mastodon|Leviathan|2004
Gojira|From Mars to Sirius|2005
Gojira|Magma|2016
Linkin Park|Hybrid Theory|2000
Rage Against the Machine|Rage Against the Machine|1992`,
'Punk': `The Clash|London Calling|1979
Ramones|Ramones|1976
Sex Pistols|Never Mind the Bollocks, Here's the Sex Pistols|1977
Dead Kennedys|Fresh Fruit for Rotting Vegetables|1980
Bad Brains|Bad Brains|1982
Black Flag|Damaged|1981
The Stooges|Raw Power|1973
Patti Smith|Horses|1975
Television|Marquee Moon|1977
Green Day|Dookie|1994
Rancid|...And Out Come the Wolves|1995
Refused|The Shape of Punk to Come|1998
Fugazi|Repeater|1990
blink-182|Enema of the State|1999
Bérurier Noir|Concerto pour détraqués|1985`,
'Pop': `Michael Jackson|Thriller|1982
Prince|Purple Rain|1984
Kate Bush|Hounds of Love|1985
The Beach Boys|Pet Sounds|1966
ABBA|Arrival|1976
Madonna|Like a Prayer|1989
Amy Winehouse|Back to Black|2006
Lana Del Rey|Born to Die|2012
Lorde|Melodrama|2017
Billie Eilish|When We All Fall Asleep, Where Do We Go?|2019
The Weeknd|After Hours|2020
Dua Lipa|Future Nostalgia|2020
Harry Styles|Fine Line|2019
Björk|Homogenic|1997
Christine and the Queens|Chaleur humaine|2014
Stromae|Racine carrée|2013
Angèle|Brol|2018`,
'Électro': `Daft Punk|Discovery|2001
Daft Punk|Homework|1997
Daft Punk|Random Access Memories|2013
Air|Moon Safari|1998
Justice|Cross|2007
Kraftwerk|Trans-Europe Express|1977
Massive Attack|Mezzanine|1998
Portishead|Dummy|1994
Aphex Twin|Selected Ambient Works 85-92|1992
Boards of Canada|Music Has the Right to Children|1998
The Chemical Brothers|Dig Your Own Hole|1997
The Prodigy|The Fat of the Land|1997
Burial|Untrue|2007
Jean-Michel Jarre|Oxygène|1976
St Germain|Tourist|2000
Kavinsky|OutRun|2013
Gorillaz|Demon Days|2005
DJ Shadow|Endtroducing.....|1996
Laurent Garnier|Unreasonable Behaviour|2000`,
'Jazz': `Miles Davis|Kind of Blue|1959
Miles Davis|Bitches Brew|1970
John Coltrane|A Love Supreme|1965
John Coltrane|Blue Train|1958
The Dave Brubeck Quartet|Time Out|1959
Charles Mingus|Mingus Ah Um|1959
Herbie Hancock|Head Hunters|1973
Bill Evans Trio|Waltz for Debby|1962
Art Blakey & The Jazz Messengers|Moanin'|1959
Chet Baker|Chet Baker Sings|1954
Nina Simone|Pastel Blues|1965
Sonny Rollins|Saxophone Colossus|1957
Eric Dolphy|Out to Lunch!|1964
Pharoah Sanders|Karma|1969
Alice Coltrane|Journey in Satchidananda|1971
Kamasi Washington|The Epic|2015`,
'Soul': `Marvin Gaye|What's Going On|1971
Stevie Wonder|Songs in the Key of Life|1976
Stevie Wonder|Innervisions|1973
Aretha Franklin|I Never Loved a Man the Way I Love You|1967
Al Green|Let's Stay Together|1972
Otis Redding|Otis Blue|1965
Curtis Mayfield|Curtis|1970
Isaac Hayes|Hot Buttered Soul|1969
Bill Withers|Still Bill|1972
Sade|Diamond Life|1984
D'Angelo|Voodoo|2000
Erykah Badu|Baduizm|1997
Frank Ocean|Blonde|2016
Solange|A Seat at the Table|2016
SZA|Ctrl|2017`,
'Funk': `Parliament|Mothership Connection|1975
Funkadelic|Maggot Brain|1971
Sly & The Family Stone|There's a Riot Goin' On|1971
Curtis Mayfield|Super Fly|1972
Earth, Wind & Fire|That's the Way of the World|1975
The Meters|Rejuvenation|1974
Betty Davis|They Say I'm Different|1974
Ohio Players|Fire|1974
James Brown|The Payback|1973
Rick James|Street Songs|1981
Jamiroquai|Travelling Without Moving|1996
Vulfpeck|The Beautiful Game|2016`,
'Disco': `Chic|C'est Chic|1978
Donna Summer|Bad Girls|1979
Michael Jackson|Off the Wall|1979
Bee Gees|Spirits Having Flown|1979
Cerrone|Supernature|1977
Sister Sledge|We Are Family|1979
Diana Ross|diana|1980
Grace Jones|Nightclubbing|1981
Sylvester|Step II|1978
Giorgio Moroder|From Here to Eternity|1977
Jessie Ware|What's Your Pleasure?|2020`,
'Reggae': `Bob Marley & The Wailers|Exodus|1977
Bob Marley & The Wailers|Catch a Fire|1973
Peter Tosh|Legalize It|1976
Burning Spear|Marcus Garvey|1975
The Congos|Heart of the Congos|1977
Toots & The Maytals|Funky Kingston|1973
Lee "Scratch" Perry & The Upsetters|Super Ape|1976
Augustus Pablo|King Tubbys Meets Rockers Uptown|1976
Jacob Miller|Who Say Jah No Dread|1975
Black Uhuru|Red|1981
The Specials|The Specials|1979
Alpha Blondy|Jerusalem|1986`,
'Blues': `Robert Johnson|King of the Delta Blues Singers|1961
Muddy Waters|Electric Mud|1968
Howlin' Wolf|Howlin' Wolf|1962
B.B. King|Live at the Regal|1965
John Lee Hooker|The Healer|1989
Albert King|Born Under a Bad Sign|1967
Stevie Ray Vaughan|Texas Flood|1983
Janis Joplin|Pearl|1971
The Black Keys|Brothers|2010
Ali Farka Touré|Talking Timbuktu|1994`,
'Folk': `Bob Dylan|The Freewheelin' Bob Dylan|1963
Bob Dylan|Blood on the Tracks|1975
Nick Drake|Pink Moon|1972
Joni Mitchell|Blue|1971
Leonard Cohen|Songs of Leonard Cohen|1967
Simon & Garfunkel|Bridge Over Troubled Water|1970
Johnny Cash|At Folsom Prison|1968
Neil Young|Harvest|1972
Bon Iver|For Emma, Forever Ago|2007
Fleet Foxes|Fleet Foxes|2008
Sufjan Stevens|Carrie & Lowell|2015
Elliott Smith|Either/Or|1997`,
'Chanson française': `Serge Gainsbourg|Histoire de Melody Nelson|1971
Alain Bashung|Fantaisie militaire|1998
Jacques Brel|Les Marquises|1977
Georges Brassens|Les copains d'abord|1964
Barbara|L'Aigle noir|1970
Françoise Hardy|La question|1971
Jacques Dutronc|Et moi, et moi, et moi|1966
Véronique Sanson|Amoureuse|1972
Michel Polnareff|Polnareff's|1971
Brigitte Fontaine|Comme à la radio|1969
Étienne Daho|Pop satori|1986
Benjamin Biolay|La superbe|2009
Clara Luciani|Sainte-Victoire|2018
Feu! Chatterton|Palais d'argile|2021`,
'Classique': `Glenn Gould|Bach: The Goldberg Variations|1955
Ludovico Einaudi|Una mattina|2004
Max Richter|The Blue Notebooks|2004
Philip Glass|Glassworks|1982
Steve Reich|Music for 18 Musicians|1978
Nils Frahm|Spaces|2013
Jóhann Jóhannsson|Orphée|2016
Ryuichi Sakamoto|async|2017`,
'Musiques du monde': `Fela Kuti|Zombie|1976
Mulatu Astatke|Mulatu of Ethiopia|1972
Buena Vista Social Club|Buena Vista Social Club|1997
Jorge Ben|África Brasil|1976
João Gilberto|Getz/Gilberto|1964
Os Mutantes|Os Mutantes|1968
Amadou & Mariam|Dimanche à Bamako|2005
Tinariwen|Aman Iman|2007
Cesária Évora|Miss Perfumado|1992
Khruangbin|Con todo el mundo|2018
Manu Chao|Clandestino|1998
Ravi Shankar|Three Ragas|1956`,
'Bande originale': `Vangelis|Blade Runner|1994
Ennio Morricone|Le bon, la brute et le truand|1966
John Williams|Star Wars|1977
Hans Zimmer|Interstellar|2014
Cliff Martinez|Drive|2011
Joe Hisaishi|Le voyage de Chihiro|2001
Angelo Badalamenti|Twin Peaks|1990
Éric Serra|Le grand bleu|1988
Vladimir Cosma|Diva|1981
Trent Reznor & Atticus Ross|The Social Network|2010
Daft Punk|TRON: Legacy|2010
Yann Tiersen|Le fabuleux destin d'Amélie Poulain|2001`,
}).flatMap(([genre, t]) => t.split('\n').map(l => { const [artist, title, year] = l.split('|'); return { artist, title, year, genre }; }));
