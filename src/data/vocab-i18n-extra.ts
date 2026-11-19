import type { WordI18nEntry } from './vocabulary';

/**
 * Traducciones completas de gramática y ejemplo para Alemán (de) e Italiano (it).
 * Garantizan la localización estricta de la Biblioteca: con lengua materna de/it,
 * ningún texto de ayuda cae al español ni al inglés (verificado por la suite de QA).
 * Las comillas tipográficas „…" / «…» evitan colisiones con las comillas de TS.
 */
export const EXTRA_I18N: Record<string, { de?: WordI18nEntry; it?: WordI18nEntry }> = {
  nihao: {
    de: { grammar: 'Universelle Begrüßung. Wörtlich „du + gut". Wird zu jeder Tageszeit verwendet.', example: 'Hallo, Herr Lehrer!' },
    it: { grammar: 'Saluto universale. Letteralmente «tu + bene». Si usa a qualsiasi ora del giorno.', example: 'Ciao, professore!' },
  },
  xiexie: {
    de: { grammar: 'Die zweite Silbe trägt den neutralen Ton. Antwort: 不客气 (gern geschehen).', example: 'Danke für deine Hilfe.' },
    it: { grammar: 'La seconda sillaba porta il tono neutro. Risposta: 不客气 (di niente).', example: 'Grazie per il tuo aiuto.' },
  },
  zaijian: {
    de: { grammar: 'Wörtlich „wieder + sehen": bis wir uns das nächste Mal sehen.', example: 'Bis morgen, tschüss!' },
    it: { grammar: 'Letteralmente «di nuovo + vedere»: alla prossima volta che ci vediamo.', example: 'A domani, ciao!' },
  },
  wo: {
    de: { grammar: 'Personalpronomen der 1. Person. Ändert sich weder im Singular noch als Objekt.', example: 'Ich bin Student.' },
    it: { grammar: 'Pronome di prima persona. Non cambia né al singolare né come oggetto.', example: 'Sono uno studente.' },
  },
  ni: {
    de: { grammar: 'Informelles Personalpronomen der 2. Person. Die höfliche Form ist 您 (nín).', example: 'Wie heißt du?' },
    it: { grammar: 'Pronome informale di seconda persona. La forma cortese è 您 (nín).', example: 'Come ti chiami?' },
  },
  ta: {
    de: { grammar: 'Männliches Pronomen. 她 (tā) ist „sie" und wird gleich ausgesprochen.', example: 'Er ist mein Freund.' },
    it: { grammar: 'Pronome maschile. 她 (tā) è «lei» e si pronuncia allo stesso modo.', example: 'Lui è il mio amico.' },
  },
  ta2: {
    de: { grammar: 'Weibliches Pronomen. Das Radikal 女 (Frau) zeigt das Geschlecht an.', example: 'Sie ist Ärztin.' },
    it: { grammar: 'Pronome femminile. Il radicale 女 (donna) indica il genere.', example: 'Lei è medico.' },
  },
  shi: {
    de: { grammar: 'Kopulaverb „sein". Wird nicht mit Adjektiven verwendet: dort steht 很 (hěn).', example: 'Ich bin Spanier.' },
    it: { grammar: 'Verbo copulativo «essere». Non si usa con gli aggettivi: lì va 很 (hěn).', example: 'Sono spagnolo.' },
  },
  de: {
    de: { grammar: 'Possessivpartikel: 我的 = mein, 你的 = dein. Immer im neutralen Ton.', example: 'Das ist mein Buch.' },
    it: { grammar: 'Particella possessiva: 我的 = mio, 你的 = tuo. Sempre in tono neutro.', example: 'Questo è il mio libro.' },
  },
  bu: {
    de: { grammar: 'Verneint Verben in Gegenwart/Zukunft. Vor einem weiteren 4. Ton wird es zum 2. Ton: 不对 bùduì.', example: 'Ich bin kein Lehrer.' },
    it: { grammar: 'Nega i verbi al presente/futuro. Davanti a un altro 4º tono passa al 2º: 不对 bùduì.', example: 'Non sono un professore.' },
  },
  hao: {
    de: { grammar: 'Adjektiv „gut". 很好 = sehr gut; 好吗 macht daraus eine Frage.', example: 'Mir geht es sehr gut, danke.' },
    it: { grammar: 'Aggettivo «buono». 很好 = molto bene; 好吗 lo trasforma in domanda.', example: 'Sto molto bene, grazie.' },
  },
  ai: {
    de: { grammar: 'Verb „lieben". Auch „gern mögen": 我爱喝咖啡 = ich liebe Kaffee.', example: 'Ich liebe dich.' },
    it: { grammar: 'Verbo «amare». Anche «piacere tantissimo»: 我爱喝咖啡 = adoro il caffè.', example: 'Ti amo.' },
  },
  chi: {
    de: { grammar: 'Verb „essen". 吃饭 (chīfàn) = essen (wörtlich „Reis essen").', example: 'Ich möchte essen.' },
    it: { grammar: 'Verbo «mangiare». 吃饭 (chīfàn) = mangiare (letteralmente «mangiare riso»).', example: 'Voglio mangiare.' },
  },
  he: {
    de: { grammar: 'Verb „trinken". Das Radikal 口 (Mund) deutet die Handlung an.', example: 'Was trinkst du?' },
    it: { grammar: 'Verbo «bere». Il radicale 口 (bocca) suggerisce l\'azione.', example: 'Cosa bevi?' },
  },
  shui: {
    de: { grammar: 'Substantiv. 开水 (kāishuǐ) = abgekochtes Wasser, in China sehr üblich.', example: 'Ich trinke Wasser.' },
    it: { grammar: 'Sostantivo. 开水 (kāishuǐ) = acqua bollita, molto comune in Cina.', example: 'Bevo acqua.' },
  },
  cha: {
    de: { grammar: 'Substantiv. Die Teekultur ist zentral: 绿茶 (grüner Tee), 红茶 (schwarzer Tee).', example: 'Ich trinke gern Tee.' },
    it: { grammar: 'Sostantivo. La cultura del tè è centrale: 绿茶 (tè verde), 红茶 (tè nero).', example: 'Mi piace bere il tè.' },
  },
  fan: {
    de: { grammar: 'Bedeutet „gekochter Reis" und erweitert „Mahlzeit". 吃饭 = essen.', example: 'Essen wir.' },
    it: { grammar: 'Significa «riso cotto» e per estensione «pasto». 吃饭 = mangiare.', example: 'Mangiamo.' },
  },
  jia: {
    de: { grammar: 'Bedeutet sowohl „Zuhause" als auch „Familie". 回家 = nach Hause gehen.', example: 'Ich möchte nach Hause gehen.' },
    it: { grammar: 'Significa sia «casa» sia «famiglia». 回家 = tornare a casa.', example: 'Voglio tornare a casa.' },
  },
  xuexiao: {
    de: { grammar: 'Zusammengesetztes Substantiv: 学 (lernen) + 校 (Einrichtung).', example: 'Die Schule ist groß.' },
    it: { grammar: 'Sostantivo composto: 学 (imparare) + 校 (istituto).', example: 'La scuola è grande.' },
  },
  laoshi: {
    de: { grammar: 'Wird auch als respektvoller Titel nach dem Nachnamen verwendet: 王老师.', example: 'Hallo, Herr Lehrer!' },
    it: { grammar: 'Si usa anche come titolo di rispetto dopo il cognome: 王老师.', example: 'Ciao, professore!' },
  },
  xuesheng: {
    de: { grammar: '学 (studieren) + 生 (Leben/Person). Zweite Silbe im neutralen Ton.', example: 'Ich bin Student an der Universität.' },
    it: { grammar: '学 (studiare) + 生 (vita/persona). Seconda sillaba in tono neutro.', example: 'Sono uno studente universitario.' },
  },
  zhongguo: {
    de: { grammar: 'Wörtlich „Reich der Mitte": 中 (Mitte) + 国 (Land).', example: 'Ich war in China.' },
    it: { grammar: 'Letteralmente «Regno di Mezzo»: 中 (centro) + 国 (paese).', example: 'Sono stato in Cina.' },
  },
  zhongwen: {
    de: { grammar: '中 (China) + 文 (Schriftsprache). Für die gesprochene Sprache sagt man auch 汉语.', example: 'Ich lerne Chinesisch.' },
    it: { grammar: '中 (Cina) + 文 (lingua scritta). Per la lingua parlata si dice anche 汉语.', example: 'Studio il cinese.' },
  },
  pengyou: {
    de: { grammar: 'Substantiv. 交朋友 (jiāo péngyǒu) = Freunde finden.', example: 'Er ist mein guter Freund.' },
    it: { grammar: 'Sostantivo. 交朋友 (jiāo péngyǒu) = fare amicizia.', example: 'Lui è il mio buon amico.' },
  },
  mama: {
    de: { grammar: 'Liebevolles Reduplikationswort; die zweite Silbe ist neutral.', example: 'Ich liebe meine Mama.' },
    it: { grammar: 'Parola reduplicata affettuosa; la seconda sillaba è neutra.', example: 'Voglio bene alla mia mamma.' },
  },
  baba: {
    de: { grammar: 'Familiäre Reduplikation wie 妈妈. Zweite Silbe neutral.', example: 'Mein Papa ist groß.' },
    it: { grammar: 'Reduplicazione familiare, come 妈妈. Seconda sillaba neutra.', example: 'Il mio papà è alto.' },
  },
  mao: {
    de: { grammar: 'Substantiv. Das Radikal 犭zeigt ein Tier an. Zählwort: 一只猫.', example: 'Ich habe eine Katze.' },
    it: { grammar: 'Sostantivo. Il radicale 犭indica un animale. Numerativo: 一只猫.', example: 'Ho un gatto.' },
  },
  gou: {
    de: { grammar: 'Substantiv. 小狗 (xiǎogǒu) = Hündchen, sehr liebevoll gebraucht.', example: 'Dieser Hund ist sehr niedlich.' },
    it: { grammar: 'Sostantivo. 小狗 (xiǎogǒu) = cagnolino, usato con molto affetto.', example: 'Questo cane è molto carino.' },
  },
  shu: {
    de: { grammar: 'Substantiv. Zählwort: 一本书 (ein Buch). 看书 = lesen.', example: 'Ich lese gerade.' },
    it: { grammar: 'Sostantivo. Numerativo: 一本书 (un libro). 看书 = leggere.', example: 'Sto leggendo.' },
  },
  zi: {
    de: { grammar: 'Jedes chinesische Schriftzeichen ist ein 字. 写字 = Zeichen schreiben.', example: 'Dieses Zeichen ist schwierig.' },
    it: { grammar: 'Ogni carattere cinese è un 字. 写字 = scrivere caratteri.', example: 'Questo carattere è difficile.' },
  },
  qian: {
    de: { grammar: 'Substantiv. 多少钱？(duōshao qián) = wie viel kostet das?', example: 'Wie viel kostet das?' },
    it: { grammar: 'Sostantivo. 多少钱？(duōshao qián) = quanto costa?', example: 'Quanto costa questo?' },
  },
  jintian: {
    de: { grammar: 'Zeitwort: steht vor dem Verb. 昨天 gestern, 明天 morgen.', example: 'Heute bin ich sehr beschäftigt.' },
    it: { grammar: 'Parola temporale: va prima del verbo. 昨天 ieri, 明天 domani.', example: 'Oggi sono molto occupato.' },
  },
  mingtian: {
    de: { grammar: 'Zukünftige Zeit. Nicht mit 早上 (am Morgen) verwechseln.', example: 'Bis morgen!' },
    it: { grammar: 'Tempo futuro. Da non confondere con 早上 (di mattina).', example: 'A domani!' },
  },
  zuotian: {
    de: { grammar: 'Vergangene Zeit. Bei vergangenen Handlungen verwendet man meist 了.', example: 'Gestern hat es geregnet.' },
    it: { grammar: 'Tempo passato. Con le azioni passate si usa di solito 了.', example: 'Ieri ha piovuto.' },
  },
  xianzai: {
    de: { grammar: 'Markiert die Gegenwart: 现在几点？= wie spät ist es jetzt?', example: 'Wie spät ist es jetzt?' },
    it: { grammar: 'Segna il momento presente: 现在几点？= che ore sono adesso?', example: 'Che ore sono adesso?' },
  },
  nian: {
    de: { grammar: 'Für das Alter: 我二十岁 = ich bin 20 Jahre alt (ohne 是).', example: 'Frohes neues Jahr!' },
    it: { grammar: 'Per dire l\'età: 我二十岁 = ho 20 anni (senza 是).', example: 'Felice Anno Nuovo!' },
  },
  yue: {
    de: { grammar: 'Die Monate sind Zahl + 月: 一月 Januar, 二月 Februar …', example: 'Mein Geburtstag ist im März.' },
    it: { grammar: 'I mesi sono numero + 月: 一月 gennaio, 二月 febbraio…', example: 'Il mio compleanno è a marzo.' },
  },
  xingqi: {
    de: { grammar: 'Wochentage: 星期一 Montag … 星期六 Samstag, 星期天 Sonntag.', example: 'Montags bin ich sehr beschäftigt.' },
    it: { grammar: 'Giorni: 星期一 lunedì … 星期六 sabato, 星期天 domenica.', example: 'Il lunedì sono molto occupato.' },
  },
  dian: {
    de: { grammar: 'Für die Uhrzeit: 三点 = 3 Uhr. 半 = halb: 三点半 (halb vier).', example: 'Es ist fünf Uhr.' },
    it: { grammar: 'Per l\'ora: 三点 = le 3. 半 = e mezza: 三点半.', example: 'Sono le cinque.' },
  },
  kan: {
    de: { grammar: 'Sehr vielseitiges Verb: 看书 lesen, 看电影 einen Film sehen, 看见 erblicken.', example: 'Ich möchte einen Film sehen.' },
    it: { grammar: 'Verbo molto versatile: 看书 leggere, 看电影 vedere un film, 看见 scorgere.', example: 'Voglio vedere un film.' },
  },
  ting: {
    de: { grammar: 'Verb. 听音乐 = Musik hören. 听不懂 = beim Hören nicht verstehen.', example: 'Ich höre gerade Musik.' },
    it: { grammar: 'Verbo. 听音乐 = ascoltare musica. 听不懂 = non capire all\'ascolto.', example: 'Sto ascoltando musica.' },
  },
  shuo: {
    de: { grammar: 'Verb. 说中文 = Chinesisch sprechen. 说话 = sich unterhalten.', example: 'Sie kann Chinesisch sprechen.' },
    it: { grammar: 'Verbo. 说中文 = parlare cinese. 说话 = conversare.', example: 'Lei sa parlare cinese.' },
  },
  xie: {
    de: { grammar: 'Verb. 写字 = Schriftzeichen von Hand schreiben.', example: 'Ich kann meinen Namen schreiben.' },
    it: { grammar: 'Verbo. 写字 = scrivere caratteri a mano.', example: 'So scrivere il mio nome.' },
  },
  mai: {
    de: { grammar: 'Achtung: 买 (mǎi, 3. Ton) = kaufen; 卖 (mài, 4. Ton) = verkaufen.', example: 'Ich möchte das kaufen.' },
    it: { grammar: 'Attenzione: 买 (mǎi, 3º tono) = comprare; 卖 (mài, 4º tono) = vendere.', example: 'Voglio comprare questo.' },
  },
  qu: {
    de: { grammar: 'Bewegungsverb. 去学校 = zur Schule gehen. Gegenteil: 来 (kommen).', example: 'Morgen fahre ich nach Peking.' },
    it: { grammar: 'Verbo di movimento. 去学校 = andare a scuola. Opposto: 来 (venire).', example: 'Domani vado a Pechino.' },
  },
  lai: {
    de: { grammar: 'Bewegungsverb hin zum Sprecher. 回来 = zurückkommen.', example: 'Wann kommst du?' },
    it: { grammar: 'Verbo di movimento verso chi parla. 回来 = tornare.', example: 'Quando vieni?' },
  },
  zou: {
    de: { grammar: 'Gehen/zu Fuß gehen. Umgangssprachlich auch „weggehen": 我走了 = ich gehe jetzt.', example: 'Gehen wir.' },
    it: { grammar: 'Camminare. Anche colloquialmente «andarsene»: 我走了 = me ne vado.', example: 'Andiamo.' },
  },
  zuo2: {
    de: { grammar: 'Sich setzen und auch ein Verkehrsmittel nehmen: 坐火车 = den Zug nehmen.', example: 'Setz dich, bitte!' },
    it: { grammar: 'Sedersi e anche prendere un mezzo: 坐火车 = prendere il treno.', example: 'Siediti, per favore!' },
  },
  kai: {
    de: { grammar: 'Öffnen (开门), fahren/lenken (开车), einschalten (开灯). Mehrzweckverb.', example: 'Öffne bitte die Tür.' },
    it: { grammar: 'Aprire (开门), guidare (开车), accendere (开灯). Verbo multiuso.', example: 'Apri la porta, per favore.' },
  },
  guan: {
    de: { grammar: 'Gegenteil von 开: 关门 die Tür schließen, 关灯 das Licht ausschalten.', example: 'Schließ bitte das Fenster.' },
    it: { grammar: 'Opposto di 开: 关门 chiudere la porta, 关灯 spegnere la luce.', example: 'Chiudi la finestra, per favore.' },
  },
  shang: {
    de: { grammar: 'Richtungswort und Verb: 上课 = zum Unterricht gehen, 楼上 = oberes Stockwerk.', example: 'Er ist oben.' },
    it: { grammar: 'Direzione e verbo: 上课 = andare a lezione, 楼上 = piano di sopra.', example: 'Lui è di sopra.' },
  },
  xia: {
    de: { grammar: 'Richtungswort: 下面 = unterhalb. 下雨 = regnen, 下雪 = schneien.', example: 'Das Buch liegt unter dem Tisch.' },
    it: { grammar: 'Direzione: 下面 = sotto. 下雨 = piovere, 下雪 = nevicare.', example: 'Il libro è sotto il tavolo.' },
  },
  li: {
    de: { grammar: 'Lokalpartikel: 家里 = zu Hause, 水里 = im Wasser. Auch 里边.', example: 'Die Katze ist im Haus.' },
    it: { grammar: 'Locativo: 家里 = a casa, 水里 = dentro l\'acqua. Anche 里边.', example: 'Il gatto è dentro casa.' },
  },
  duo: {
    de: { grammar: 'Adjektiv/Adverb. 多少 = wie viel. 多 + Verb = etwas mehr tun.', example: 'Hier sind viele Leute.' },
    it: { grammar: 'Aggettivo/avverbio. 多少 = quanto. 多 + verbo = fare di più qualcosa.', example: 'Qui c\'è molta gente.' },
  },
  shao: {
    de: { grammar: 'Gegenteil von 多. 多少 (duōshao) zusammen = „wie viel".', example: 'Ich habe wenig Geld.' },
    it: { grammar: 'Opposto di 多. 多少 (duōshao) insieme = «quanto».', example: 'Ho pochi soldi.' },
  },
  da: {
    de: { grammar: 'Adjektiv. Mit 太: 太大了 = zu groß.', example: 'Dieser Apfel ist groß.' },
    it: { grammar: 'Aggettivo. Con 太: 太大了 = troppo grande.', example: 'Questa mela è grande.' },
  },
  xiao: {
    de: { grammar: 'Adjektiv. 小 + Substantiv drückt Zuneigung aus: 小猫 = Kätzchen.', example: 'Mein Haus ist klein.' },
    it: { grammar: 'Aggettivo. 小 + sostantivo esprime affetto: 小猫 = gattino.', example: 'La mia casa è piccola.' },
  },
  gao: {
    de: { grammar: 'Für Personen und Dinge. 高兴 (gāoxìng) = froh, gleiche Wurzel.', example: 'Er ist groß.' },
    it: { grammar: 'Per persone e cose. 高兴 (gāoxìng) = contento, stessa radice.', example: 'Lui è alto.' },
  },
  xin: {
    de: { grammar: 'Adjektiv. 新年 = Neujahr. Gegenteil: 旧 (jiù, alt/gebraucht).', example: 'Das ist mein neues Handy.' },
    it: { grammar: 'Aggettivo. 新年 = Anno Nuovo. Opposto: 旧 (jiù, vecchio/usato).', example: 'Questo è il mio cellulare nuovo.' },
  },
  kuai: {
    de: { grammar: 'Adjektiv „schnell"; 快 + Verb = „fast/gleich": 快到了 (sind gleich da).', example: 'Der Zug ist schnell.' },
    it: { grammar: 'Aggettivo «veloce»; 快 + verbo = «quasi/sul punto di»: 快到了.', example: 'Il treno è veloce.' },
  },
  man: {
    de: { grammar: 'Gegenteil von 快. 慢走 (mànzǒu) = höflicher Abschied, „geh langsam".', example: 'Sprich bitte langsamer.' },
    it: { grammar: 'Opposto di 快. 慢走 (mànzǒu) = saluto cortese, «vai piano».', example: 'Parla più piano, per favore.' },
  },
  re: {
    de: { grammar: 'Adjektiv. 热水 = heißes Wasser (das bevorzugte in China).', example: 'Heute ist es sehr heiß.' },
    it: { grammar: 'Aggettivo. 热水 = acqua calda (la preferita in Cina).', example: 'Oggi fa molto caldo.' },
  },
  leng: {
    de: { grammar: 'Adjektiv für Wetter und Dinge. 冷水 = kaltes Wasser.', example: 'Im Winter ist es kalt.' },
    it: { grammar: 'Aggettivo per clima e cose. 冷水 = acqua fredda.', example: 'In inverno fa freddo.' },
  },
  hong: {
    de: { grammar: 'Glücksfarbe in China. 红茶 = schwarzer Tee (wörtlich „roter").', example: 'Ich mag Rot.' },
    it: { grammar: 'Colore fortunato in Cina. 红茶 = tè nero (letteralmente «rosso»).', example: 'Mi piace il rosso.' },
  },
  lan: {
    de: { grammar: 'Farbe. 蓝天 = blauer Himmel. Mit 色 (-sè) sagt man „die Farbe Blau".', example: 'Der Himmel ist sehr blau.' },
    it: { grammar: 'Colore. 蓝天 = cielo azzurro. Aggiungi 色 (-sè) per dire «colore blu».', example: 'Il cielo è molto azzurro.' },
  },
  lv: {
    de: { grammar: 'Farbe. 绿茶 = grüner Tee. Das ü wird auf Tastaturen als v getippt.', example: 'Der Baum ist grün.' },
    it: { grammar: 'Colore. 绿茶 = tè verde. La ü si scrive con v sulle tastiere.', example: 'L\'albero è verde.' },
  },
  huang: {
    de: { grammar: 'Farbe. 黄河 = der Gelbe Fluss, Wiege der chinesischen Zivilisation.', example: 'Die Banane ist gelb.' },
    it: { grammar: 'Colore. 黄河 = il Fiume Giallo, culla della civiltà cinese.', example: 'La banana è gialla.' },
  },
  yu: {
    de: { grammar: 'Substantiv; „es regnet" heißt 下雨 (xiàyǔ, „Regen herabsteigen").', example: 'Draußen regnet es.' },
    it: { grammar: 'Sostantivo; per piovere si dice 下雨 (xiàyǔ, «far scendere pioggia»).', example: 'Fuori sta piovendo.' },
  },
  taiyang: {
    de: { grammar: 'Wörtlich „großes Yang". 晒太阳 = sich sonnen.', example: 'Heute scheint die Sonne stark.' },
    it: { grammar: 'Letteralmente «grande yang». 晒太阳 = prendere il sole.', example: 'Oggi il sole picchia forte.' },
  },
  yueliang: {
    de: { grammar: '月 (Mond) + 亮 (hell). Zentral beim Mondfest.', example: 'Der Mond ist wunderschön.' },
    it: { grammar: '月 (luna) + 亮 (luminoso). Centrale nella Festa di Metà Autunno.', example: 'La luna è bellissima.' },
  },
  shan: {
    de: { grammar: 'Das Zeichen zeichnet drei Gipfel. 上山 = auf den Berg steigen.', example: 'Dieser Berg ist sehr hoch.' },
    it: { grammar: 'Il carattere disegna tre picchi. 上山 = salire sulla montagna.', example: 'Quella montagna è molto alta.' },
  },
  hai2: {
    de: { grammar: 'Radikal 氵(Wasser). 上海 (Shànghǎi) = „über dem Meer".', example: 'Ich mag das Meer.' },
    it: { grammar: 'Radicale 氵(acqua). 上海 (Shànghǎi) = «sul mare».', example: 'Mi piace il mare.' },
  },
  hua: {
    de: { grammar: 'Substantiv. 花园 = Garten. Auch Verb „ausgeben": 花钱.', example: 'Diese Blume ist wunderschön.' },
    it: { grammar: 'Sostantivo. 花园 = giardino. Anche verbo «spendere»: 花钱.', example: 'Questo fiore è bellissimo.' },
  },
  niao: {
    de: { grammar: 'Das Zeichen hat die Form eines Vogels. Zählwort: 一只鸟.', example: 'Der Vogel fliegt am Himmel.' },
    it: { grammar: 'Il carattere ha la forma di un uccello. Numerativo: 一只鸟.', example: 'L\'uccello vola nel cielo.' },
  },
  yu2: {
    de: { grammar: '鱼 (yú) klingt wie 余 (Überfluss): darum Symbol des Wohlstands.', example: 'Die Katze isst gern Fisch.' },
    it: { grammar: '鱼 (yú) suona come 余 (abbondanza): per questo è simbolo di prosperità.', example: 'Al gatto piace mangiare il pesce.' },
  },
  huoche: {
    de: { grammar: 'Wörtlich „Feuerwagen". 火车站 = Bahnhof.', example: 'Ich fahre mit dem Zug nach Shanghai.' },
    it: { grammar: 'Letteralmente «carro di fuoco». 火车站 = stazione ferroviaria.', example: 'Vado a Shanghai in treno.' },
  },
  feiji: {
    de: { grammar: '飞 (fliegen) + 机 (Maschine). 机场 = Flughafen.', example: 'Das Flugzeug ist schnell.' },
    it: { grammar: '飞 (volare) + 机 (macchina). 机场 = aeroporto.', example: 'L\'aereo è veloce.' },
  },
  shouji: {
    de: { grammar: 'Wörtlich „Handmaschine": 手 (Hand) + 机 (Maschine).', example: 'Mein Handy hat keinen Akku mehr.' },
    it: { grammar: 'Letteralmente «macchina da mano»: 手 (mano) + 机 (macchina).', example: 'Il mio cellulare è scarico.' },
  },
  diannao: {
    de: { grammar: 'Wörtlich „elektrisches Gehirn": 电 (Elektrizität) + 脑 (Gehirn).', example: 'Ich arbeite mit dem Computer.' },
    it: { grammar: 'Letteralmente «cervello elettrico»: 电 (elettricità) + 脑 (cervello).', example: 'Lavoro con il computer.' },
  },
  yinyue: {
    de: { grammar: 'Achtung: 乐 wird in 快乐 (kuàilè, glücklich) auch lè gelesen.', example: 'Ich mag chinesische Musik.' },
    it: { grammar: 'Attenzione: 乐 si legge anche lè in 快乐 (kuàilè, felice).', example: 'Mi piace la musica cinese.' },
  },
  dianying: {
    de: { grammar: '电 (elektrisch) + 影 (Schatten/Bild). 电影院 = Kino.', example: 'Am Abend gehen wir ins Kino.' },
    it: { grammar: '电 (elettrico) + 影 (ombra/immagine). 电影院 = cinema.', example: 'Di sera andiamo al cinema.' },
  },
  gongzuo: {
    de: { grammar: 'Substantiv und Verb. 找工作 = einen Job suchen.', example: 'Ich arbeite in Peking.' },
    it: { grammar: 'Sostantivo e verbo. 找工作 = cercare lavoro.', example: 'Lavoro a Pechino.' },
  },
  yisheng: {
    de: { grammar: '医 (Medizin) + 生. 医院 (yīyuàn) = Krankenhaus.', example: 'Sie ist Ärztin.' },
    it: { grammar: '医 (medicina) + 生. 医院 (yīyuàn) = ospedale.', example: 'Lei è medico.' },
  },
  shangdian: {
    de: { grammar: '商 (Handel) + 店 (Laden). 商店关门了 = der Laden hat geschlossen.', example: 'Wo ist der Laden?' },
    it: { grammar: '商 (commercio) + 店 (negozio). 商店关门了 = il negozio ha chiuso.', example: 'Dov\'è il negozio?' },
  },
  pingguo: {
    de: { grammar: 'Zählwort: 一个苹果. „Apfel" klingt ähnlich wie „Frieden" (平安).', example: 'Ich esse jeden Tag einen Apfel.' },
    it: { grammar: 'Numerativo: 一个苹果. «Mela» suona simile a «pace» (平安).', example: 'Mangio una mela ogni giorno.' },
  },
  niunai: {
    de: { grammar: '牛 (Kuh) + 奶 (Milch). 奶茶 (nǎichá) = Milchtee.', example: 'Am Morgen trinke ich Milch.' },
    it: { grammar: '牛 (mucca) + 奶 (latte). 奶茶 (nǎichá) = tè al latte.', example: 'La mattina bevo latte.' },
  },
  kafei: {
    de: { grammar: 'Phonetische Entlehnung. 咖啡店 = Café/Kaffeehaus.', example: 'Ich möchte einen Kaffee.' },
    it: { grammar: 'Prestito fonetico. 咖啡店 = caffetteria.', example: 'Voglio un caffè.' },
  },
  mianbao: {
    de: { grammar: '面 (Mehl) + 包 (Teilchen). 包子 (baozi) = gedämpftes Brötchen.', example: 'Dieses Brot ist sehr lecker.' },
    it: { grammar: '面 (farina) + 包 (panino). 包子 (baozi) = panino al vapore.', example: 'Questo pane è molto buono.' },
  },
  rou: {
    de: { grammar: 'Allgemeines Substantiv für „Fleisch". 牛肉 = Rindfleisch, 猪肉 = Schweinefleisch.', example: 'Ich esse kein Fleisch.' },
    it: { grammar: 'Sostantivo generico per «carne». 牛肉 = manzo, 猪肉 = maiale.', example: 'Non mangio carne.' },
  },
  shuiguo: {
    de: { grammar: '水 (Wasser/saftig) + 果 (Frucht). Zwei 3. Töne hintereinander.', example: 'Das Obst ist frisch.' },
    it: { grammar: '水 (acqua/succoso) + 果 (frutto). Due terzi toni di seguito.', example: 'La frutta è fresca.' },
  },
  yifu: {
    de: { grammar: 'Substantiv. 穿衣服 = sich anziehen. Zweite Silbe neutral.', example: 'Diese Kleidung ist sehr hübsch.' },
    it: { grammar: 'Sostantivo. 穿衣服 = vestirsi. Seconda sillaba neutra.', example: 'Questo vestito è molto bello.' },
  },
  ren: {
    de: { grammar: 'Das Zeichen zeichnet einen gehenden Menschen. 中国人 = Chinese (Person).', example: 'China hat viele Menschen.' },
    it: { grammar: 'Il carattere disegna una persona che cammina. 中国人 = cinese (persona).', example: 'La Cina ha molta gente.' },
  },
  piaoliang: {
    de: { grammar: 'Für Personen und Dinge. 帅 (shuài) = gut aussehend, nur für Männer.', example: 'Deine Kleidung ist sehr hübsch.' },
    it: { grammar: 'Per persone e cose. 帅 (shuài) = bello solo per uomini.', example: 'Il tuo vestito è molto bello.' },
  },
  gaoxing: {
    de: { grammar: '认识你很高兴 = schön, dich kennenzulernen (klassische Floskel).', example: 'Schön, dich kennenzulernen.' },
    it: { grammar: '认识你很高兴 = piacere di conoscerti (frase classica).', example: 'Piacere di conoscerti.' },
  },
  mang: {
    de: { grammar: 'Adjektiv. 很忙 = sehr beschäftigt. Höfliche Frage: 你忙吗？', example: 'Ich bin in letzter Zeit sehr beschäftigt.' },
    it: { grammar: 'Aggettivo. 很忙 = molto occupato. Domanda cortese: 你忙吗？', example: 'Ultimamente sono molto occupato.' },
  },
  lei: {
    de: { grammar: 'Adjektiv. 累了 = müde werden / müde sein (了 markiert den Wechsel).', example: 'Heute bin ich zu müde.' },
    it: { grammar: 'Aggettivo. 累了 = stancarsi / essere stanco (了 segna il cambiamento).', example: 'Oggi sono troppo stanco.' },
  },
  xiang: {
    de: { grammar: '想 + Verb = Lust haben zu; 想 + Substantiv = vermissen.', example: 'Ich möchte Chinesisch lernen.' },
    it: { grammar: '想 + verbo = aver voglia di; 想 + sostantivo = sentire la mancanza.', example: 'Voglio imparare il cinese.' },
  },
  hui: {
    de: { grammar: 'Modalverb für erlernte Fähigkeiten: 会说中文 = Chinesisch sprechen können.', example: 'Ich kann ein bisschen Chinesisch sprechen.' },
    it: { grammar: 'Verbo modale per abilità apprese: 会说中文 = saper parlare cinese.', example: 'So parlare un po\' di cinese.' },
  },
  keyi: {
    de: { grammar: 'Modalverb für Erlaubnis: 我可以…? = darf ich…? Antwort: 可以 / 不可以.', example: 'Darf ich hereinkommen?' },
    it: { grammar: 'Modale di permesso: 我可以…? = posso…? Risposta: 可以 / 不可以.', example: 'Posso entrare?' },
  },
  yao: {
    de: { grammar: 'Direktes Modalverb: 我要水 = ich möchte Wasser. Auch nahe Zukunft: 要下雨了.', example: 'Ich möchte einen Tee.' },
    it: { grammar: 'Modale diretto: 我要水 = voglio acqua. Anche futuro prossimo: 要下雨了.', example: 'Voglio un tè.' },
  },
  you: {
    de: { grammar: 'Besitz und Existenz. Die Verneinung ist besonders: 没有 (niemals 不有).', example: 'Ich habe zwei Freunde.' },
    it: { grammar: 'Possesso ed esistenza. La negazione è speciale: 没有 (mai 不有).', example: 'Ho due amici.' },
  },
  zai: {
    de: { grammar: 'Ort: 我在家 = ich bin zu Hause. Verlaufsform: 我在吃饭 = ich esse gerade.', example: 'Bist du zu Hause?' },
    it: { grammar: 'Posizione: 我在家 = sono a casa. Progressivo: 我在吃饭 = sto mangiando.', example: 'Sei a casa?' },
  },
  le: {
    de: { grammar: 'Markiert eine abgeschlossene Handlung oder einen Zustandswechsel. Immer neutraler Ton.', example: 'Ich habe schon gegessen.' },
    it: { grammar: 'Segna un\'azione completata o un cambio di stato. Sempre tono neutro.', example: 'Ho già mangiato.' },
  },
  ma: {
    de: { grammar: 'Wird ans Ende gesetzt für Ja/Nein-Fragen: 你好吗？= geht es dir gut?', example: 'Bist du Student?' },
    it: { grammar: 'Si aggiunge alla fine per domande sì/no: 你好吗？= stai bene?', example: 'Sei uno studente?' },
  },
  hen: {
    de: { grammar: 'Bei Adjektiven steht fast immer 很: 他很高. Ohne 很 klänge es vergleichend.', example: 'Chinesisch ist sehr interessant.' },
    it: { grammar: 'Con gli aggettivi appare quasi sempre 很: 他很高. Senza 很 suonerebbe comparativo.', example: 'Il cinese è molto interessante.' },
  },
  dou: {
    de: { grammar: 'Adverb: steht vor dem Verb. 我们都是学生 = wir sind alle Studenten.', example: 'Wir alle mögen Tee.' },
    it: { grammar: 'Avverbio: va prima del verbo. 我们都是学生 = siamo tutti studenti.', example: 'A tutti piace il tè.' },
  },
  pijiu: {
    de: { grammar: '酒 (jiǔ) = Alkohol allgemein. 白酒 = chinesischer Schnaps.', example: 'Er möchte ein Bier.' },
    it: { grammar: '酒 (jiǔ) = alcol in generale. 白酒 = liquore bianco cinese.', example: 'Lui vuole una birra.' },
  },
  wanfan: {
    de: { grammar: '晚 (Abend/Nacht) + 饭 (Mahlzeit). 早饭 Frühstück, 午饭 Mittagessen.', example: 'Wir essen um sieben zu Abend.' },
    it: { grammar: '晚 (sera/notte) + 饭 (pasto). 早饭 colazione, 午饭 pranzo.', example: 'Ceniamo alle sette.' },
  },
  guanxi: {
    de: { grammar: 'Schlüsselsubstantiv: 有关系 = in Beziehung stehen; 没关系 = macht nichts.', example: 'Wir haben eine sehr gute Beziehung.' },
    it: { grammar: 'Sostantivo chiave: 有关系 = essere in relazione; 没关系 = non fa niente.', example: 'Abbiamo un\'ottima relazione.' },
  },
  jingyan: {
    de: { grammar: 'Unzählbares Substantiv: 有经验 = Erfahrung haben (ohne Zählwort).', example: 'Er hat viel Berufserfahrung.' },
    it: { grammar: 'Sostantivo non numerabile: 有经验 = avere esperienza (senza numerativo).', example: 'Lui ha molta esperienza lavorativa.' },
  },
  huanjing: {
    de: { grammar: 'Gilt für Natur (环境好) und sozialen Kontext (学习环境).', example: 'Die Umgebung hier ist wunderschön.' },
    it: { grammar: 'Vale per la natura (环境好) e il contesto sociale (学习环境).', example: 'L\'ambiente qui è splendido.' },
  },
  jiejue: {
    de: { grammar: 'Verb: 解决问题 = ein Problem lösen. Das Problem „wird gelöst", es „löst sich nicht von selbst".', example: 'Wir haben das Problem gelöst.' },
    it: { grammar: 'Verbo: 解决问题 = risolvere un problema. Il problema «si risolve», non «si risolve da solo».', example: 'Abbiamo risolto il problema.' },
  },
  anpai: {
    de: { grammar: 'Verb und Substantiv: 安排时间 = die Zeit einteilen.', example: 'Ich organisiere das morgige Treffen.' },
    it: { grammar: 'Verbo e sostantivo: 安排时间 = organizzare il tempo.', example: 'Organizzo la riunione di domani.' },
  },
  bijiao: {
    de: { grammar: 'Als Adverb = „ziemlich": 比较好 = ziemlich gut.', example: 'Das ist ziemlich einfach.' },
    it: { grammar: 'Come avverbio = «piuttosto»: 比较好 = piuttosto buono.', example: 'Questo è piuttosto facile.' },
  },
  bianhua: {
    de: { grammar: 'Substantiv und Verb. 变化很大 = hat sich sehr verändert.', example: 'Die Stadt verändert sich schnell.' },
    it: { grammar: 'Sostantivo e verbo. 变化很大 = è cambiato molto.', example: 'La città cambia in fretta.' },
  },
  chengji: {
    de: { grammar: 'Für Noten und Leistungen: 成绩好 = gute Noten bekommen.', example: 'Meine Noten haben sich verbessert.' },
    it: { grammar: 'Per voti e risultati: 成绩好 = prendere buoni voti.', example: 'I miei voti sono migliorati.' },
  },
  fangfa: {
    de: { grammar: 'Substantiv: 学习方法 = Lernmethode. Zählwort: 个.', example: 'Diese Methode ist sehr nützlich.' },
    it: { grammar: 'Sostantivo: 学习方法 = metodo di studio. Numerativo: 个.', example: 'Questo metodo è molto utile.' },
  },
  fangbian: {
    de: { grammar: 'Adjektiv: 很方便 = sehr praktisch. 方便的话 = wenn es dir passt.', example: 'Die U-Bahn ist sehr bequem.' },
    it: { grammar: 'Aggettivo: 很方便 = molto pratico. 方便的话 = se ti fa comodo.', example: 'La metropolitana è molto comoda.' },
  },
  ganxie: {
    de: { grammar: 'Formeller als 谢谢: 非常感谢你 = ich danke dir sehr.', example: 'Ich danke dir für deine Hilfe.' },
    it: { grammar: 'Più formale di 谢谢: 非常感谢你 = ti ringrazio molto.', example: 'Ti ringrazio per il tuo aiuto.' },
  },
  jihui: {
    de: { grammar: 'Substantiv: 有机会 = die Gelegenheit haben; 抓住机会 = sie ergreifen.', example: 'Das ist eine gute Gelegenheit.' },
    it: { grammar: 'Sostantivo: 有机会 = avere l\'opportunità; 抓住机会 = coglierla.', example: 'Questa è una buona opportunità.' },
  },
  jieguo: {
    de: { grammar: 'Substantiv und Konnektor („als Ergebnis"): 结果我赢了.', example: 'Das Prüfungsergebnis war gut.' },
    it: { grammar: 'Sostantivo e connettore («come risultato»): 结果我赢了.', example: 'Il risultato dell\'esame è stato buono.' },
  },
  jinbu: {
    de: { grammar: 'Verb/Substantiv: 进步很快 = schnelle Fortschritte machen. Wörtlich „Schritt vorwärts".', example: 'Dein Chinesisch hat Fortschritte gemacht.' },
    it: { grammar: 'Verbo/sostantivo: 进步很快 = progredire in fretta. Letterale «passo avanti».', example: 'Il tuo cinese è migliorato.' },
  },
  kunnan: {
    de: { grammar: 'Adjektiv und Substantiv: 有困难 = Schwierigkeiten haben.', example: 'Dieses Problem ist schwierig.' },
    it: { grammar: 'Aggettivo e sostantivo: 有困难 = avere difficoltà.', example: 'Questo problema è difficile.' },
  },
  liaojie: {
    de: { grammar: 'Tiefer als 知道: 了解中国文化 = die chinesische Kultur gründlich kennen.', example: 'Ich möchte China gründlich kennenlernen.' },
    it: { grammar: 'Più profondo di 知道: 了解中国文化 = conoscere a fondo la cultura cinese.', example: 'Voglio conoscere la Cina a fondo.' },
  },
  yinxiang: {
    de: { grammar: '第一印象 = erster Eindruck. 给我留下印象 = hat mir Eindruck gemacht.', example: 'Sie hat mir einen guten Eindruck hinterlassen.' },
    it: { grammar: '第一印象 = prima impressione. 给我留下印象 = mi ha lasciato un\'impressione.', example: 'Lei mi ha lasciato una buona impressione.' },
  },
  zeren: {
    de: { grammar: '负责任 = verantwortungsbewusst sein; 承担责任 = die Verantwortung übernehmen.', example: 'Das ist meine Verantwortung.' },
    it: { grammar: '负责任 = essere responsabile; 承担责任 = assumersi la responsabilità.', example: 'Questa è la mia responsabilità.' },
  },
  youshi: {
    de: { grammar: 'Gegenteil von 劣势 (Nachteil). 有优势 = im Vorteil sein.', example: 'Chinesisch zu sprechen ist ein Vorteil.' },
    it: { grammar: 'Opposto di 劣势 (svantaggio). 有优势 = avere un vantaggio.', example: 'Saper parlare cinese è un vantaggio.' },
  },
  goutong: {
    de: { grammar: 'Verb für tiefe Kommunikation: 多沟通 = mehr kommunizieren.', example: 'Wir kommunizieren sehr gut miteinander.' },
    it: { grammar: 'Verbo di comunicazione profonda: 多沟通 = comunicare di più.', example: 'Comunichiamo molto bene.' },
  },
  xiaolv: {
    de: { grammar: '效率高/低 = effizient/ineffizient. Sehr gebräuchlich im Arbeitsleben.', example: 'Diese Methode ist sehr effizient.' },
    it: { grammar: '效率高/低 = efficiente/inefficiente. Molto usato nel lavoro.', example: 'Questo metodo è molto efficiente.' },
  },
  xianxiang: {
    de: { grammar: 'Formelles Substantiv: 社会现象 = gesellschaftliches Phänomen.', example: 'Das ist ein häufiges Phänomen.' },
    it: { grammar: 'Sostantivo formale: 社会现象 = fenomeno sociale.', example: 'Questo è un fenomeno comune.' },
  },
  gongxian: {
    de: { grammar: '做贡献 = einen Beitrag leisten. Formeller/positiver Sprachgebrauch.', example: 'Er hat einen großen Beitrag geleistet.' },
    it: { grammar: '做贡献 = contribuire. Registro formale/positivo.', example: 'Lui ha dato un grande contributo.' },
  },
  biaozhun: {
    de: { grammar: '标准普通话 = Standard-Mandarin. Auch Adjektiv: 很标准.', example: 'Deine Aussprache ist sehr standardgemäß.' },
    it: { grammar: '标准普通话 = mandarino standard. Anche aggettivo: 很标准.', example: 'La tua pronuncia è molto standard.' },
  },
  jieduan: {
    de: { grammar: 'Substantiv: 学习阶段 = Lernphase.', example: 'Dies ist eine neue Etappe.' },
    it: { grammar: 'Sostantivo: 学习阶段 = fase di apprendimento.', example: 'Questa è una nuova tappa.' },
  },
  jingzheng: {
    de: { grammar: '竞争激烈 = harter Wettbewerb. Verb und Substantiv.', example: 'Der Wettbewerb auf dem Markt ist groß.' },
    it: { grammar: '竞争激烈 = concorrenza feroce. Verbo e sostantivo.', example: 'La concorrenza del mercato è grande.' },
  },
  chuantong: {
    de: { grammar: '传统文化 = traditionelle Kultur. Adjektiv und Substantiv.', example: 'Ich mag die traditionelle Kultur.' },
    it: { grammar: '传统文化 = cultura tradizionale. Aggettivo e sostantivo.', example: 'Mi piace la cultura tradizionale.' },
  },
  zunzhong: {
    de: { grammar: 'Verb: 尊重别人 = andere respektieren.', example: 'Wir müssen uns gegenseitig respektieren.' },
    it: { grammar: 'Verbo: 尊重别人 = rispettare gli altri.', example: 'Dobbiamo rispettarci a vicenda.' },
  },
  tiaozhan: {
    de: { grammar: '接受挑战 = die Herausforderung annehmen. Verb und Substantiv.', example: 'Chinesisch zu lernen ist eine Herausforderung.' },
    it: { grammar: '接受挑战 = accettare la sfida. Verbo e sostantivo.', example: 'Imparare il cinese è una sfida.' },
  },
  caifang: {
    de: { grammar: 'Verb der Medien: 接受采访 = ein Interview geben.', example: 'Der Journalist interviewte den Star.' },
    it: { grammar: 'Verbo dei media: 接受采访 = rilasciare un\'intervista.', example: 'Il giornalista ha intervistato la star.' },
  },
  'pin fan': {
    de: { grammar: 'Formelles Adjektiv: 频繁发生 = häufig vorkommen.', example: 'Geschäftsreisen sind in letzter Zeit häufig.' },
    it: { grammar: 'Aggettivo formale: 频繁发生 = accadere di frequente.', example: 'Ultimamente i viaggi di lavoro sono frequenti.' },
  },
  qushi: {
    de: { grammar: 'Substantiv: 发展趋势 = Entwicklungstrend.', example: 'Das ist ein globaler Trend.' },
    it: { grammar: 'Sostantivo: 发展趋势 = tendenza di sviluppo.', example: 'Questa è una tendenza globale.' },
  },
  maodun: {
    de: { grammar: 'Wörtlich „Speer-Schild". Auch Adjektiv: 心里很矛盾.', example: 'Seine Worte sind widersprüchlich.' },
    it: { grammar: 'Letteralmente «lancia-scudo». Anche aggettivo: 心里很矛盾.', example: 'Le sue parole sono contraddittorie.' },
  },
  benzhi: {
    de: { grammar: 'Philosophisches Substantiv: 本质上 = im Wesentlichen.', example: 'Was ist das Wesen des Problems?' },
    it: { grammar: 'Sostantivo filosofico: 本质上 = nell\'essenza.', example: 'Qual è l\'essenza del problema?' },
  },
  chouxiang: {
    de: { grammar: 'Adjektiv: 抽象概念 = abstraktes Konzept.', example: 'Dieses Konzept ist sehr abstrakt.' },
    it: { grammar: 'Aggettivo: 抽象概念 = concetto astratto.', example: 'Questo concetto è molto astratto.' },
  },
  quanwei: {
    de: { grammar: 'Substantiv/Adjektiv: 权威专家 = anerkannte Autorität.', example: 'Er ist eine Autorität auf diesem Gebiet.' },
    it: { grammar: 'Sostantivo/aggettivo: 权威专家 = esperto autorevole.', example: 'Lui è un\'autorità in questo campo.' },
  },
  jingjie: {
    de: { grammar: 'Stufe persönlicher oder künstlerischer Verwirklichung: 很高的境界.', example: 'Seine Kalligrafie erreicht ein höchstes Niveau.' },
    it: { grammar: 'Livello di realizzazione personale o artistica: 很高的境界.', example: 'La sua calligrafia raggiunge un livello altissimo.' },
  },
  yunniang: {
    de: { grammar: 'Von „Wein gären" zu „einen Plan ausbrüten": 酝酿计划.', example: 'Der Plan reift gerade.' },
    it: { grammar: 'Da «fermentare il vino» a «covare un piano»: 酝酿计划.', example: 'Il piano sta maturando.' },
  },
  huihuang: {
    de: { grammar: 'Adjektiv großer Leistung: 辉煌的成就 = glorreiche Erfolge.', example: 'Diese Stadt hat eine glorreiche Geschichte.' },
    it: { grammar: 'Aggettivo di grande successo: 辉煌的成就 = successi gloriosi.', example: 'Questa città ha una storia gloriosa.' },
  },
  niudai: {
    de: { grammar: 'Verbindendes Band: 友谊的纽带 = Band der Freundschaft.', example: 'Die Sprache ist das Band der Kultur.' },
    it: { grammar: 'Vincolo che unisce: 友谊的纽带 = legame di amicizia.', example: 'La lingua è il vincolo della cultura.' },
  },
  zhuoyue: {
    de: { grammar: 'Gehobener Stil: 卓越的贡献 = außergewöhnlicher Beitrag.', example: 'Sie erzielte außergewöhnliche Ergebnisse.' },
    it: { grammar: 'Registro elevato: 卓越的贡献 = contributo eccezionale.', example: 'Lei ha ottenuto risultati eccezionali.' },
  },
  geju: {
    de: { grammar: 'Gesamtsicht: 大格局 = groß denken. Heute sehr gebräuchlich.', example: 'Man braucht eine breite Vision im Leben.' },
    it: { grammar: 'Visione d\'insieme: 大格局 = pensare in grande. Molto usato oggi.', example: 'Bisogna avere una visione ampia nella vita.' },
  },
  kanke: {
    de: { grammar: 'Für beschwerliche Wege und Leben: 坎坷的经历.', example: 'Sein Leben war sehr hart.' },
    it: { grammar: 'Per cammini e vite difficili: 坎坷的经历.', example: 'La sua vita è stata molto dura.' },
  },
  chuaimo: {
    de: { grammar: 'Die Absichten anderer durchdenken: 揣摩他的意思.', example: 'Ich versuche zu verstehen, was er denkt.' },
    it: { grammar: 'Analizzare le intenzioni altrui: 揣摩他的意思.', example: 'Cerco di capire cosa pensa.' },
  },
};
