/**
 * Konteringsmallar — a searchable catalog of Swedish bookkeeping posting
 * patterns ("how do I book X?"), compiled and verified (2026-07) from
 * Fortnox Företagsguiden, Bokforingstips, Björn Lundén and Skatteverket.
 *
 * Each guide is a self-contained recipe: the scenario, the exact voucher rows
 * (BAS accounts, D/K, what each amount is), and the caveats/thresholds that
 * make it right or wrong. Amounts are described, not fixed — the caller
 * substitutes real numbers.
 *
 * Year-sensitive values are annotated with the year they apply to
 * (prisbasbelopp, milersättning, traktamente, gåvogränser, skattesatser).
 * Re-verify those when a new year starts.
 */

export interface GuideRow {
  /** BAS account number (string, per project convention) */
  account: string;
  /** "D" debit or "K" credit */
  side: "D" | "K";
  /** What the amount on this row is (e.g. "nettolön", "moms 25% av netto") */
  amount: string;
  description?: string;
}

export interface BookingGuide {
  id: string;
  /** Swedish title, the canonical name of the scenario */
  title: string;
  /** Search keywords, Swedish + English, lowercase */
  keywords: string[];
  category:
    | "lön & personal"
    | "inköp & kostnader"
    | "försäljning & betalväxlar"
    | "moms"
    | "periodisering & bokslut"
    | "eget kapital & ägare"
    | "lån & finans"
    | "fordon"
    | "utrikeshandel & moms"
    | "pragmatisk hantering"
    | "rättelser";
  /** 2-5 sentence explanation of when/why this pattern applies */
  explanation: string;
  rows: GuideRow[];
  /** Rules, limits, and gotchas — thresholds annotated with year */
  caveats: string[];
  sources: string[];
}

export const BOOKING_GUIDES: BookingGuide[] = [
  // ───────────────────────── LÖN & PERSONAL ─────────────────────────
  {
    id: "lonekorning",
    title: "Löneutbetalning med skatteavdrag och arbetsgivaravgift",
    keywords: ["lön", "löneutbetalning", "bruttolön", "nettolön", "personalskatt", "arbetsgivaravgift", "salary", "payroll", "aga"],
    category: "lön & personal",
    explanation: "Vid lönekörning bokförs bruttolönen som kostnad (7010 arbetare / 7210 tjänstemän / 7220 företagsledning), avdragen preliminärskatt som skuld till Skatteverket och nettolönen från bank. Arbetsgivaravgiften (31,42 % av bruttolön + förmånsvärden, 2026) bokförs samtidigt som lönen, inte vid betalning.",
    rows: [
      { account: "7210", side: "D", amount: "bruttolön", description: "Löner tjänstemän (7010 arbetare)" },
      { account: "2710", side: "K", amount: "preliminärskatt enligt skattetabell" },
      { account: "1930", side: "K", amount: "nettolön (brutto − skatt)" },
      { account: "7510", side: "D", amount: "31,42 % × bruttolön (2026)", description: "AGA-kostnad" },
      { account: "2731", side: "K", amount: "samma AGA-belopp", description: "AGA-skuld" }
    ],
    caveats: [
      "AGA full sats 31,42 % (2026); 10,21 % för den som fyllt 67 vid årets ingång; ungdomsnedsättning 20,81 % (födda 2003–2007, upp till 25 000 kr/mån, 2026)",
      "Förmånsvärden ingår i AGA-underlaget men inte i kontant lön",
      "AGI (arbetsgivardeklaration på individnivå) lämnas månadsvis"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/loneutbetalning", "https://www.skatteverket.se/foretag/arbetsgivare/arbetsgivaravgifterochskatteavdrag/arbetsgivaravgifter.4.233f91f71260075abe8800020817.html"]
  },
  {
    id: "skattekonto",
    title: "Skattekontot (1630): inbetalning och avräkning av skatter",
    keywords: ["skattekonto", "1630", "arbetsgivardeklaration", "f-skatt", "preliminärskatt", "tax account", "skatteverket dragning"],
    category: "lön & personal",
    explanation: "Skattekontot 1630 är ett avräkningskonto. Inbetalning från bank: D 1630 / K 1930. När Skatteverket sedan drar AGA, personalskatt, F-skatt och moms bokas respektive skuldkonto bort mot 1630. Använd alltid 1630 som mellansteg i AB — aldrig 1930 direkt.",
    rows: [
      { account: "2731", side: "D", amount: "arbetsgivaravgift enligt AGI" },
      { account: "2710", side: "D", amount: "anställdas skatteavdrag" },
      { account: "2510", side: "D", amount: "månadens debiterade F-skatt (AB; alt 2518)" },
      { account: "2650", side: "D", amount: "moms enligt momsdeklaration" },
      { account: "1630", side: "K", amount: "summan av dragningarna" }
    ],
    caveats: [
      "Inbetalning: D 1630 / K 1930 (separat verifikat)",
      "Intäktsränta på skattekontot: 1630 D / 8314 K (skattefri). Kostnadsränta: 8423 D / 1630 K (ej avdragsgill)",
      "Enskild firma: skattekontohändelser bokförs mot 2012/2018 — F-skatt är privat skatt"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/skattekonto", "https://www.bokforingstips.se/artikel/bokforing/skattedeklaration-arbetsgivare.aspx"]
  },
  {
    id: "semesterloneskuld",
    title: "Semesterlöneskuld med upplupna sociala avgifter",
    keywords: ["semesterlöneskuld", "semester", "semesteravsättning", "2920", "7290", "vacation pay", "holiday pay"],
    category: "lön & personal",
    explanation: "Intjänad men ej uttagen semester bokförs som upplupen skuld, normalt månadsvis med schablonen 12 % av bruttolön (semesterlagens procentregel). Sociala avgifter på skulden bokas samtidigt. Vid uttag återförs skulden i stället för att lönen kostnadsförs igen.",
    rows: [
      { account: "7290", side: "D", amount: "12 % av bruttolön", description: "Tjänstemän (7090 kollektivanställda)" },
      { account: "2920", side: "K", amount: "samma belopp", description: "Upplupna semesterlöner" },
      { account: "7519", side: "D", amount: "31,42 % av semesterlönen" },
      { account: "2941", side: "K", amount: "samma belopp", description: "Upplupna sociala avgifter" }
    ],
    caveats: [
      "12 % är lagens miniminivå (25 dagar); kollektivavtal kan ge mer (t.ex. 13 %)",
      "Vid utbetalning: D 2920 + D 2941 mot lönekörningens konton — inte via 7010/7210 igen"
    ],
    sources: ["https://bjornlunden.com/se/bjornkoll/blogg/bokfora-semesterloneskuld-praktiska-konteringsexempel/", "https://www.bokforingstips.se/artikel/bokforing/semesterlon-semesterersattning.aspx"]
  },
  {
    id: "milersattning",
    title: "Milersättning för egen bil i tjänsten",
    keywords: ["milersättning", "bilersättning", "7331", "mileage", "25 kr per mil", "tjänsteresa", "körjournal"],
    category: "lön & personal",
    explanation: "Skattefri milersättning 2026: egen bil 25 kr/mil, förmånsbil bensin/diesel 12 kr/mil, förmånsbil el 9,50 kr/mil (oförändrat sedan 2023). Ersättning över schablonen är skattepliktig lön (prelskatt + AGA) på 7332. Kräver körjournal: datum, sträcka, syfte.",
    rows: [
      { account: "7331", side: "D", amount: "mil × 25 kr (2026, inom schablon)", description: "Skattefri bilersättning" },
      { account: "7332", side: "D", amount: "eventuell överskjutande del (lönebehandlas)" },
      { account: "1930", side: "K", amount: "totalt utbetalt" }
    ],
    caveats: [
      "Skattepliktig del ska med i AGI och ger AGA",
      "Enskild firma: avdrag på 5841 (ägaren kan inte få lön)"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/milersattning", "https://www.skatteverket.se/privat/skatter/beloppochprocent/2026.4.1522bf3f19aea8075ba21.html"]
  },
  {
    id: "traktamente",
    title: "Traktamente vid tjänsteresa",
    keywords: ["traktamente", "dagtraktamente", "nattraktamente", "7321", "per diem", "tjänsteresa", "övernattning"],
    category: "lön & personal",
    explanation: "Skattefria schablonbelopp inrikes 2026: helt dagtraktamente 300 kr (höjt från 290 kr 2025), halvt 150 kr, natt 150 kr. Kräver övernattning och resa >50 km från bostad/arbetsplats. Överskjutande del är skattepliktig lön (7322).",
    rows: [
      { account: "7321", side: "D", amount: "dagar × schablonbelopp (300/150/150 kr, 2026)", description: "Skattefritt, Sverige" },
      { account: "7322", side: "D", amount: "eventuell överskjutande del (prelskatt + AGA)" },
      { account: "1930", side: "K", amount: "totalt utbetalt" }
    ],
    caveats: [
      "Måltidsavdrag om arbetsgivaren betalat mat (+ ev. kostförmån)",
      "Avresa efter 12:00 / hemkomst före 19:00 → halvt traktamente; efter 3 månader reduceras till 70 %",
      "Utlandstraktamente: normalbelopp per land, konto 7323/7324"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/traktamente", "https://www.skatteverket.se/privat/skatter/arbeteochinkomst/traktamente.4.dfe345a107ebcc9baf80006547.html"]
  },
  {
    id: "friskvard",
    title: "Friskvårdsbidrag",
    keywords: ["friskvård", "friskvårdsbidrag", "gymkort", "wellness", "personalvård", "7699"],
    category: "lön & personal",
    explanation: "Skattefri personalvårdsförmån upp till 5 000 kr/år per anställd (2026), erbjuds alla på lika villkor. Bokförs som övrig personalkostnad; momsen avdragsgill (6 % på motion/idrott, 25 % annat).",
    rows: [
      { account: "7699", side: "D", amount: "nettobelopp (alt 7690)" },
      { account: "2641", side: "D", amount: "moms (6 % motion / 25 % annat)" },
      { account: "1930", side: "K", amount: "brutto (alt 2440/2820)" }
    ],
    caveats: [
      "Överskrids 5 000 kr blir HELA bidraget skattepliktigt — inte bara överskjutande del",
      "Gränsen gäller FRISKVÅRDSBIDRAG (ersättning mot kvitto). Naturaförmån som arbetsgivaren tillhandahåller direkt (t.ex. gym på kontoret, gemensam träningsaktivitet) bedöms i stället som 'enklare slag och mindre värde' och kan i vissa fall överstiga beloppet",
      "Gäller inte enskild näringsidkare själv (ej anställd); utrustning ingår inte"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/friskvardsbidrag", "https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/personalvardsformanmotionochfriskvard.4.3016b5d91791bf546791431.html"]
  },
  {
    id: "bilforman",
    title: "Bilförmån och drivmedelsförmån",
    keywords: ["bilförmån", "drivmedelsförmån", "förmånsvärde", "7385", "company car", "förmån", "fringe benefit"],
    category: "lön & personal",
    explanation: "Bilens faktiska kostnader bokförs löpande (7385/56xx). Förmånsvärdet är inget nytt kostnadsflöde utan ett beskattningsunderlag: den anställde skattar på det och arbetsgivaren betalar AGA. Vanligt är att bokföra förmånsvärdet netto-noll för dokumentation.",
    rows: [
      { account: "7385", side: "D", amount: "förmånsvärde/mån", description: "Kostnader för fri bil" },
      { account: "7399", side: "K", amount: "samma belopp", description: "Motkonto förmåner — nollställer" },
      { account: "7512", side: "D", amount: "31,42 % × förmånsvärdet", description: "AGA på förmåner" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "Drivmedelsförmån: anställd beskattas för 120 % av marknadsvärdet, AGA-underlag 100 %",
      "Nettolöneavdrag från anställd sänker bilförmånsvärdet krona för krona (kredit 7388)",
      "Förmåner redovisas per individ i AGI månadsvis"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/formaner.aspx", "https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/bilforman/drivmedelsforman.4.3016b5d91791bf546791a89.html"]
  },
  {
    id: "styrelsearvode",
    title: "Styrelsearvode / arvode till ej anställd",
    keywords: ["styrelsearvode", "arvode", "7240", "board fee", "uppdragstagare", "ej anställd"],
    category: "lön & personal",
    explanation: "Styrelsearvode beskattas som tjänst även utan anställning: bolaget drar preliminärskatt (30 % vid sidoinkomst) och betalar AGA. Kostnaden bokförs på 7240 Styrelsearvoden, inte 7010/7210.",
    rows: [
      { account: "7240", side: "D", amount: "bruttoarvode" },
      { account: "2710", side: "K", amount: "skatteavdrag (30 % sidoinkomst)" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "31,42 % × brutto (2026)" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "HFD-praxis: styrelsearvode kan normalt inte faktureras via eget bolag",
      "Intjänat men ej utbetalt vid bokslut periodiseras på 2910 Upplupna löner"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/styrelsearvoden.aspx"]
  },

  {
    id: "sjuklon",
    title: "Sjuklön och karensavdrag",
    keywords: ["sjuklön", "sjuk", "karensavdrag", "karens", "sick pay", "sjukfrånvaro", "dag 1-14"],
    category: "lön & personal",
    explanation: "Arbetsgivaren betalar sjuklön dag 1–14 med 80 % av lön och förmåner, minus ett karensavdrag på 20 % av en genomsnittlig veckas sjuklön. Sjuklönen bokförs på egna lönekonton (7081 kollektivanställda / 7281 tjänstemän) men behandlas i övrigt som vanlig lön: preliminärskatt och full arbetsgivaravgift.",
    rows: [
      { account: "7281", side: "D", amount: "sjuklön 80 % minus karensavdrag (tjänstemän; 7081 arbetare)" },
      { account: "2710", side: "K", amount: "preliminärskatt" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "31,42 % × sjuklönen (2026)" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "Från dag 15 tar Försäkringskassan över (sjukpenning) — ingen lönekostnad, ev. kollektivavtalad utfyllnad",
      "Läkarintyg krävs från dag 8",
      "I praktiken körs sjuklön i lönemodulen som löneart — kontona ovan är vad som ska landa i bokföringen"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/sjuklon.aspx"]
  },
  {
    id: "loneforskott",
    title: "Löneförskott",
    keywords: ["löneförskott", "förskott", "advance", "förskott på lön", "1610"],
    category: "lön & personal",
    explanation: "Förskott på lön är ingen kostnad när det betalas ut — det är en fordran på den anställde (1610). Vid nästa lönekörning bokförs hela bruttolönen som vanligt och förskottet dras från nettoutbetalningen genom att fordran bokas bort.",
    rows: [
      { account: "1610", side: "D", amount: "förskottet", description: "Fordringar hos anställda" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Vid lönekörningen: vanlig lönekontering (7210/2710/7510/2731) men K 1610 förskottet och K 1930 endast resterande netto",
      "Förvalt konto för löneförskott är normalt 1610",
      "Skatteavdrag och AGA beräknas på hela bruttolönen vid lönekörningen, inte vid förskottet"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/loneforskott.aspx"]
  },
  {
    id: "slutlon",
    title: "Slutlön med semesterersättning",
    keywords: ["slutlön", "semesterersättning", "anställd slutar", "final pay", "uppsägning", "innestående semester"],
    category: "lön & personal",
    explanation: "När en anställd slutar betalas slutlön plus semesterersättning för intjänad ej uttagen semester (minst 12 % enligt procentregeln, eller värdet av sparade dagar). Är semesterskulden bokförd lyfts den från 2920/2941 i stället för att kostnadsföras igen; obokförd del kostnadsförs på 7285/7090.",
    rows: [
      { account: "7210", side: "D", amount: "slutmånadens bruttolön" },
      { account: "2920", side: "D", amount: "skuldförd semesterersättning", description: "Upplupna semesterlöner lyfts" },
      { account: "2941", side: "D", amount: "upplupna sociala avgifter på semestern" },
      { account: "2710", side: "K", amount: "preliminärskatt (ofta engångsskatt på semesterersättningen)" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "AGA på hela beloppet" },
      { account: "2731", side: "K", amount: "AGA-skuld (delvis redan täckt av 2941-lyftet)" }
    ],
    caveats: [
      "Semesterersättning beskattas med engångsskatt (engångsbelopp enligt Skatteverkets tabell)",
      "Ej skuldförd semester: kostnadsför på 7285 Semesterlöner tjänstemän (7090 arbetare) i stället för D 2920",
      "Slutlön ska betalas senast månaden efter anställningens slut (semesterlagen 30 §)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/semesterlon-semesterersattning.aspx"]
  },
  {
    id: "bonus",
    title: "Bonus, provision och engångsbelopp",
    keywords: ["bonus", "provision", "engångsbelopp", "engångsskatt", "commission", "retroaktiv lön"],
    category: "lön & personal",
    explanation: "Bonus och provision bokförs som vanlig lön (7010/7210 eller 7220 företagsledning) med full AGA. Skatteavdraget görs med ENGÅNGSSKATT enligt Skatteverkets engångstabell (procentsats efter årsinkomst) i stället för vanlig tabell. Beslutad men ej utbetald bonus vid bokslut skuldförs som upplupen lön.",
    rows: [
      { account: "7210", side: "D", amount: "bruttobonus" },
      { account: "2710", side: "K", amount: "engångsskatt (procent enligt engångstabell)" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "31,42 % × brutto (2026)" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "Upplupen bonus i bokslut: D 7210 / K 2910 Upplupna löner + D 7519 / K 2941 för AGA",
      "Engångsskattesatsen styrs av den anställdes beräknade årsinkomst"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/upplupna-loner.aspx"]
  },
  {
    id: "kostforman",
    title: "Kostförmån — arbetsgivarbetald lunch/mat",
    keywords: ["kostförmån", "lunch", "fri kost", "måltid anställd", "meal benefit", "personallunch"],
    category: "lön & personal",
    explanation: "Betalar företaget anställdas mat som INTE är representation (personalmöte-fika undantaget) uppstår en skattepliktig kostförmån värderad till Skatteverkets schablon per måltid. Förmånen bokförs netto-noll på lönen (som bilförmån): den anställde beskattas och AGA betalas, men måltidskostnaden är redan bokförd.",
    rows: [
      { account: "7382", side: "D", amount: "kostförmånens schablonvärde", description: "Kostnader för fria måltider" },
      { account: "7399", side: "K", amount: "samma belopp", description: "Motkonto förmåner" },
      { account: "7512", side: "D", amount: "31,42 % × förmånsvärdet" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "Slå upp aktuellt schablonvärde per måltid hos Skatteverket (justeras årligen)",
      "Undantag utan förmån: intern/extern representation, enklare förtäring ≤60 kr, hotellfrukost som ingår obligatoriskt i rumspriset, måltid på allmänna transportmedel",
      "Lunch under tjänsteresa som företaget betalar ger BÅDE kostförmån OCH måltidsavdrag på traktamentet",
      "Själva måltidskostnaden (kvittot) bokförs separat, t.ex. 7699/5831 — momsavdrag begränsat"
    ],
    sources: ["https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/kostforman.4.7459477810df5bccdd4800014922.html"]
  },
  {
    id: "lon-agare-ab",
    title: "Lön till ägare i aktiebolag",
    keywords: ["ägarlön", "lön ägare", "företagsledare", "7220", "owner salary", "eget ab", "ta ut lön"],
    category: "lön & personal",
    explanation: "Ägare som arbetar i sitt AB tar lön precis som en anställd — samma kontering som en vanlig lönekörning men kostnadskontot är 7220 Löner till företagsledare. Lön ger pensionsgrundande inkomst, jobbskatteavdrag och (t.o.m. 2025 påverkade det gränsbeloppet; från 2026 är löneuttagskravet i 3:12 slopat).",
    rows: [
      { account: "7220", side: "D", amount: "bruttolön", description: "Löner till företagsledare" },
      { account: "2710", side: "K", amount: "preliminärskatt" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "31,42 % × brutto (2026)" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "Lön vs utdelning: lön kostar AGA men ger socialförsäkringsskydd + pension; utdelning inom gränsbeloppet beskattas 20 % utan AGA — kombinera",
      "Brytpunkten för statlig skatt är ett vanligt riktmärke för ägarlön — slå upp årets värde",
      "AB får INTE låna ut till ägaren (förbjudet lån, ABL 21 kap) — ta lön eller utdelning i stället"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/loneutbetalning", "https://bjornlunden.com/se/bjornkoll/blogg/utdelning-i-famansforetag-nya-reglerna-fran-2026/"]
  },

  // ───────────────────────── INKÖP & KOSTNADER ─────────────────────────
  {
    id: "leverantorsfaktura",
    title: "Leverantörsfaktura — mottagande och betalning",
    keywords: ["leverantörsfaktura", "inköp", "2440", "supplier invoice", "faktura", "leverantörsskuld"],
    category: "inköp & kostnader",
    explanation: "Faktureringsmetoden: vid mottagande bokförs kostnaden netto, ingående momsen och bruttoskulden. Vid betalning bokas skulden bort mot bank. Bokföringsprogrammet fördelar normalt 2440 och 2641 automatiskt via förvalda konton; kostnadskontot anges/bekräftas per faktura.",
    rows: [
      { account: "4010", side: "D", amount: "netto (kostnadskonto efter art: 4xxx/5xxx/6xxx)" },
      { account: "2641", side: "D", amount: "ingående moms" },
      { account: "2440", side: "K", amount: "brutto", description: "Leverantörsskulder" }
    ],
    caveats: [
      "Betalning (separat verifikat): D 2440 / K 1930",
      "Kontantmetoden: ingen bokning vid mottagande — allt bokförs vid betalning (kostnad + 2641 + 1930)",
      "Använd gärna separata verifikationsserier för leverantörsfakturor respektive utbetalningar"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/leverantorsfaktura"]
  },
  {
    id: "representation",
    title: "Representation — extern och intern",
    keywords: ["representation", "kundmiddag", "lunch", "avdragsgill", "6071", "6072", "entertainment", "personalfest", "fika"],
    category: "inköp & kostnader",
    explanation: "Måltidskostnader vid representation är sedan 2017 ALDRIG avdragsgilla — bokförs 6072 (extern) / 7632 (intern). Men ingående moms får lyftas på underlag upp till 300 kr exkl moms per person och tillfälle. Enklare förtäring (fika ≤60 kr exkl moms/person) är avdragsgill kostnad (6071/7631). Kringkostnader (lokal, aktivitet) avdragsgilla ≤180 kr exkl moms/person.",
    rows: [
      { account: "6072", side: "D", amount: "måltidskostnad minus lyftbar moms", description: "Ej avdragsgill (extern; intern 7632)" },
      { account: "2641", side: "D", amount: "moms på max 300 kr exkl moms × antal personer (alt schablon per person)" },
      { account: "1930", side: "K", amount: "brutto" }
    ],
    caveats: [
      "Momstak 300 kr exkl moms/person/tillfälle; schablon vid mat+alkohol: 46 kr/person t.o.m. 2026-03-31, 33 kr/person fr.o.m. 2026-04-01 (matmomsen sänktes 12 %→6 %)",
      "Enklare förtäring ≤60 kr exkl moms/person → avdragsgill (6071/7631) med fullt momsavdrag",
      "Max 2 personalfester/år för momsavdrag; dricks och utländsk moms aldrig avdragsgilla",
      "Dokumentera syfte + deltagare"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/driva-foretag/lon/representation-allt-du-behover-veta", "https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/intern-representation"]
  },
  {
    id: "gavor",
    title: "Gåvor till anställda och kunder",
    keywords: ["gåva", "julgåva", "julklapp", "jubileumsgåva", "minnesgåva", "reklamgåva", "gift"],
    category: "inköp & kostnader",
    explanation: "Skattefria gåvogränser till anställda 2026: julgåva 600 kr inkl moms, jubileumsgåva 1 800 kr, minnesgåva 15 000 kr. Bokförs 7690/7699. Reklam-/representationsgåva till kund: avdragsgill upp till ca 300 kr exkl moms (6071/5980); dyrare → 6072.",
    rows: [
      { account: "7699", side: "D", amount: "netto (gåva till anställd inom gräns)" },
      { account: "2641", side: "D", amount: "moms (avdragsgill inom gränsen)" },
      { account: "1930", side: "K", amount: "brutto" }
    ],
    caveats: [
      "Överskrids gränsen blir HELA gåvan skattepliktig förmån (lön + AGA)",
      "Gåvor i pengar/presentkort inlösbara mot pengar är aldrig skattefria",
      "2025-värden: 550/1 650/15 000 kr — gränserna indexeras"
    ],
    sources: ["https://www.skatteverket.se/privat/skatter/arbeteochinkomst/formaner/gavor.4.7459477810df5bccdd4800014379.html"]
  },
  {
    id: "inventarie-forbrukning",
    title: "Inventarie eller förbrukningsinventarie (halva prisbasbeloppet)",
    keywords: ["inventarie", "förbrukningsinventarie", "direktavskrivning", "prisbasbelopp", "dator", "aktivering", "5410", "1220", "fixed asset"],
    category: "inköp & kostnader",
    explanation: "Inköp under halvt prisbasbelopp exkl moms = 29 600 kr (2026; 29 400 kr 2025) får kostnadsföras direkt på 5410, liksom korttidsinventarier (<3 års livslängd) oavsett pris. Dyrare inköp med ≥3 års livslängd aktiveras (1220 maskiner/inventarier, 1250 datorer) och skrivs av.",
    rows: [
      { account: "5410", side: "D", amount: "netto (under gränsen → direktkostnad)" },
      { account: "2641", side: "D", amount: "moms" },
      { account: "2440", side: "K", amount: "brutto (alt 1930)" }
    ],
    caveats: [
      "Aktivering i stället: D 1220/1250 netto, D 2641, K 2440 — sedan årliga avskrivningar",
      "Flera inventarier med naturligt samband (dator + skärmar, möbelgrupp) räknas som ETT inköp mot gränsen",
      "Förbrukningsmaterial (<1 års livslängd) = 5460"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/driva-foretag/bokforing/forbrukningsmaterial-och-forbrukningsinventarier-vad-ar-vad", "https://www.regeringen.se/pressmeddelanden/2025/09/prisbasbelopp-for-2026-faststallt/"]
  },
  {
    id: "avskrivningar",
    title: "Avskrivningar på inventarier",
    keywords: ["avskrivning", "planenlig", "räkenskapsenlig", "30-regeln", "20-regeln", "överavskrivning", "depreciation", "7832"],
    category: "inköp & kostnader",
    explanation: "Planenlig avskrivning fördelar anskaffningsvärdet över nyttjandeperioden (vanligen 5 år = 20 %/år). Skattemässigt: huvudregeln 30 % av restvärdet eller kompletteringsregeln 20 % av anskaffningsvärdet — välj det förmånligaste per år. Skattemässig överavskrivning utöver plan bokförs som bokslutsdisposition.",
    rows: [
      { account: "7832", side: "D", amount: "årets planenliga avskrivning", description: "Avskrivningar inventarier" },
      { account: "1229", side: "K", amount: "samma belopp", description: "Ack. avskrivningar" }
    ],
    caveats: [
      "Överavskrivning: D 8850 / K 2150 (skattemässig − planenlig); upplösning omvänt",
      "K2: förenklingsregel 5 års nyttjandeperiod tillåten",
      "Byggnader 7820-serien, bilar 7834/1249"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/avskrivningar", "https://www.fortnox.se/fortnox-foretagsguide/driva-foretag/bokforing/avskrivningar-av-inventarier-guide"]
  },
  {
    id: "leasingbil",
    title: "Billeasing (operationell) med halva momsen",
    keywords: ["leasing", "leasingbil", "billeasing", "5615", "förhöjd leasingavgift", "car lease", "halva momsen"],
    category: "fordon",
    explanation: "Operationell leasing av personbil kostnadsförs på 5615. Endast HALVA momsen får lyftas (kräver ≥100 mil/år i momspliktig verksamhet); den ej avdragsgilla halvan blir kostnad. Första förhöjd leasingavgift periodiseras över leasingperioden via 1720.",
    rows: [
      { account: "5615", side: "D", amount: "leasingavgift + ej avdragsgill momshalva" },
      { account: "2641", side: "D", amount: "halva momsen" },
      { account: "2440", side: "K", amount: "brutto (alt 1930)" }
    ],
    caveats: [
      "Första förhöjd avgift: D 1720 (avgift + momshalva), D 2641 (halva momsen), K 1930; sedan månadsvis D 5615 / K 1720 (belopp/antal månader)",
      "Leasad personbil aktiveras inte (operationell leasing enligt K2)",
      "Driftskostnader (bränsle, service) ger fullt momsavdrag även på personbil"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/leasingbil"]
  },
  {
    id: "avbetalningskop",
    title: "Avbetalningsköp av maskin/inventarie",
    keywords: ["avbetalning", "avbetalningsköp", "delbetalning", "installment", "2390", "maskinköp"],
    category: "lån & finans",
    explanation: "Vid avbetalningsköp äger företaget tillgången från start: aktivera hela priset som inventarie och boka restskulden på 2390/2391. Månadsbetalningar delas i amortering (skuldminskning) och ränta (kostnad).",
    rows: [
      { account: "1220", side: "D", amount: "anskaffningsvärde netto" },
      { account: "2641", side: "D", amount: "moms (OBS: ingen alls om personbil)" },
      { account: "1930", side: "K", amount: "kontantinsats" },
      { account: "2390", side: "K", amount: "restskuld", description: "Övriga långfristiga skulder" }
    ],
    caveats: [
      "Månadsbetalning: D 2390 (amortering) + D 8410 (ränta) / K 1930 — bokför ALDRIG amorteringsdelen som tillgång på 12xx",
      "MOMSDELS-AVIN: finansbolag (LF Finans, Wasa m.fl.) lägger ofta momsen i krediten och aviserar den som en STOR extraamortering ~3 månader efter köpet (när momsen väntas åter från SKV) — det är amortering, inte nytt köp",
      "Avins kapitalskuld minskar vid AVISERING (enligt plan), inte vid betalning — obetalda avier per balansdagen ligger som leverantörsskuld (2440) medan kapitalskulden på 23xx redan är nedräknad",
      "Extraamortering/lösen vid försäljning av maskinen: D 2390/2350 hela beloppet",
      "Kortfristig del av skulden omklassas till 28xx i bokslutet",
      "Köp-momsregler gäller (personbil = inget momsavdrag)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/laneskulder.aspx"]
  },
  {
    id: "moms-fordon",
    title: "Momsavdrag på fordon — personbil vs lätt lastbil",
    keywords: ["personbil", "lätt lastbil", "moms bil", "luftspalt", "1240", "vehicle vat", "bilköp"],
    category: "fordon",
    explanation: "Köp av personbil: INGET momsavdrag — hela beloppet inkl moms aktiveras på 1240. Leasing av personbil: 50 % momsavdrag. Lätt lastbil MED luftspalt mellan hytt och flak: fullt momsavdrag vid både köp och leasing. Utan luftspalt (skåpbil i ett stycke) klassas den som personbil.",
    rows: [
      { account: "1240", side: "D", amount: "personbil: pris INKL moms / lätt lastbil m. luftspalt: pris exkl moms" },
      { account: "2641", side: "D", amount: "endast lätt lastbil med luftspalt: full moms" },
      { account: "1930", side: "K", amount: "totalt (alt 2390 vid finansiering)" }
    ],
    caveats: [
      "Ej avdragsgill moms ingår i avskrivningsunderlaget",
      "Undantag med fullt avdrag även personbil: taxi, körskola, biluthyrning, återförsäljning",
      "Drift (bränsle/service/reparation) ger alltid fullt momsavdrag"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/kopavarorochtjanster/kopavarorellertjanstertillforetaget.4.7459477810df5bccdd480005156.html"]
  },
  {
    id: "foretagskort",
    title: "Företagskort/kreditkort och överföringar mellan egna konton",
    keywords: ["företagskort", "kreditkort", "2890", "överföring", "kortköp", "credit card", "mynt", "intern överföring"],
    category: "inköp & kostnader",
    explanation: "Kreditkortsköp bokförs på inköpsdagen: kostnad + moms mot skuldkonto 2890. När kortfakturan dras från banken nollas 2890. Överföringar mellan egna konton är aldrig intäkt/kostnad — bara likvidkonto mot likvidkonto.",
    rows: [
      { account: "6110", side: "D", amount: "netto (kostnadskonto efter art)" },
      { account: "2641", side: "D", amount: "moms" },
      { account: "2890", side: "K", amount: "brutto", description: "Kortskuld företagskort" }
    ],
    caveats: [
      "Kortfaktura dras: D 2890 / K 1930",
      "Överföring mellan egna konton: D 1940 / K 1930 (inget resultat)",
      "Privat kort för företagsköp: K 2893 (AB) eller K 2018 egen insättning (EF) i stället för 2890",
      "Stäm av 2890 mot kortfakturan månadsvis"
    ],
    sources: ["https://support.fortnox.se/produkthjalp/foretagskort/hantering-av-insattning-till-foretagskortet"]
  },
  {
    id: "inkop-privatperson",
    title: "Inköp från privatperson (utan moms)",
    keywords: ["privatperson", "inköp privat", "begagnat", "blocket", "tradera", "second hand", "utan kvitto", "vmb"],
    category: "inköp & kostnader",
    explanation: "Privatpersoner får inte ta ut moms — hela köpeskillingen bokförs utan momsavdrag på kostnads- eller tillgångskontot. Underlag krävs ändå: skriv en kvittens/köpeavtal med säljarens namn, personnummer/kontakt, datum, vara och pris (en egenupprättad verifikation enligt BFL om säljaren inte lämnar kvitto).",
    rows: [
      { account: "5410", side: "D", amount: "hela köpeskillingen (ingen moms att lyfta)", description: "eller 1220 vid aktivering / 4010 varor" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Ingen 2641-rad — det finns ingen ingående moms",
      "Vara köpt för VIDAREFÖRSÄLJNING från privatperson: vinstmarginalbeskattning (VMB) kan användas — moms endast på vinstmarginalen; egna konton (t.ex. 3020-serien) och särskilda fakturakrav",
      "Köp från ägaren själv: marknadsvärde, dokumentera extra noga (närståendetransaktion)",
      "Betalning till privatperson för ARBETE är lön/arvode (AGA + skatteavdrag), inte inköp"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/kop-fran-privatpersoner.aspx"]
  },
  {
    id: "forsakringsersattning",
    title: "Försäkringsersättning och självrisk",
    keywords: ["försäkringsersättning", "självrisk", "skada", "insurance", "3994", "6320"],
    category: "inköp & kostnader",
    explanation: "Erhållen försäkringsersättning är momsfri intäkt på 3994. Självrisk kostnadsförs på 6320. Skada, ersättning och återanskaffning är separata affärshändelser. Momsen på reparationen lyfts som vanligt.",
    rows: [
      { account: "1930", side: "D", amount: "erhållen ersättning" },
      { account: "3994", side: "K", amount: "samma belopp", description: "Försäkringsersättningar (momsfri)" }
    ],
    caveats: [
      "Reparationen bokförs separat: D 5170/6320 + D 2641 / K 2440",
      "Totalskadad tillgång utrangeras: D 1229 (ack avskr) + D 7973 (restvärde) / K 1220"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/forsakringsersattning.aspx"]
  },

  // ───────────────────────── FÖRSÄLJNING & BETALVÄXLAR ─────────────────────────
  {
    id: "kundfaktura",
    title: "Kundfaktura — utfärdande och betalning",
    keywords: ["kundfaktura", "försäljning", "1510", "3001", "customer invoice", "fakturera"],
    category: "försäljning & betalväxlar",
    explanation: "Faktureringsmetoden: vid utfärdande bokförs bruttofordran, nettointäkten och utgående momsen. Vid betalning bokas fordran bort mot bank. Kontantmetoden: en enda bokning vid betalningen.",
    rows: [
      { account: "1510", side: "D", amount: "brutto", description: "Kundfordringar" },
      { account: "3001", side: "K", amount: "netto (3001 varor 25 % / 3041 tjänster 25 %)" },
      { account: "2611", side: "K", amount: "utgående moms" }
    ],
    caveats: [
      "Betalning: D 1930 / K 1510",
      "Kundens VATType (SEVAT/EUREVERSEDVAT/EXPORT) styr momssats och konto",
      "Använd gärna separata verifikationsserier för kundfakturor respektive inbetalningar"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/kundfaktura"]
  },
  {
    id: "betalvaxlar",
    title: "Försäljning via betalväxel (Swish, Zettle, Stripe, Klarna)",
    keywords: ["swish", "zettle", "izettle", "stripe", "klarna", "betalväxel", "1580", "payment provider", "dagskassa", "transaktionsavgift"],
    category: "försäljning & betalväxlar",
    explanation: "Försäljningen bokförs BRUTTO på försäljningsdagen mot fordranskonto 1580 (underkonton per växel: 1581 Zettle, 1582 Swish...). Vid utbetalning (netto efter avgift) bokas fordran bort och avgiften kostnadsförs på 6570 — betalväxelavgifter är momsfria.",
    rows: [
      { account: "1580", side: "D", amount: "brutto försäljning", description: "Fordran betalväxel" },
      { account: "3001", side: "K", amount: "netto" },
      { account: "2611", side: "K", amount: "utgående moms" }
    ],
    caveats: [
      "Utbetalning: D 1930 (netto) + D 6570 (avgift, momsfri) / K 1580 (brutto)",
      "Moms redovisas på FÖRSÄLJNINGSDAGEN, inte utbetalningsdagen",
      "Stäm av 1580 mot växelns avräkningsrapport månadsvis; kassaregisterkrav kan gälla",
      "Swish direkt till 1930 utan växel: D 1930 / K 30xx + 2611"
    ],
    sources: ["https://www.speedledger.se/blogg/digital-forsaljning-och-digitala-inkop-swish-izettle-mm/"]
  },
  {
    id: "kundforlust",
    title: "Kundförlust — befarad, konstaterad, återvunnen",
    keywords: ["kundförlust", "befarad", "konstaterad", "osäker fordran", "bad debt", "6351", "6352", "konkurs"],
    category: "försäljning & betalväxlar",
    explanation: "Befarad förlust (förfallen, sannolikt obetald): skriv ned fordran EXKL moms — momsen får inte återtas ännu. Konstaterad (konkurs, resultatlös utmätning, ackord): boka bort hela fordran och återta utgående momsen (D 2611).",
    rows: [
      { account: "6351", side: "D", amount: "netto (konstaterad förlust)" },
      { account: "2611", side: "D", amount: "utgående momsen återtas" },
      { account: "1510", side: "K", amount: "brutto fordran" }
    ],
    caveats: [
      "Befarad (steg före): D 6352 / K 1519, endast netto",
      "Vid konstaterad efter befarad: återför även 1519 D / 6352 K",
      "Momsåtertag kräver KONSTATERAD förlust (konkurs, resultatlös KFM-utmätning med utredningsrapport); inkasso räcker inte. Undantag småbelopp: <1000 kr + kravåtgärder + ≥8 mån förfallen",
      "BOKSLUTSMETODEN: obetald faktura är inte bokförd → vid konstaterad förlust under året bokas INGENTING (alt. netto intäkt + netto förlust som nettar noll) — moms ska aldrig betalas på pengar som inte kom (ML 7:16, 8:14). Boka ALDRIG D 6351 brutto / K 3001 + K 2611",
      "BOKSLUTSMETODEN vid årsskiftet: obetalda fakturor som INTE är konstaterade förluster på balansdagen måste momsredovisas i årets sista period (ML 7:16 st 2)",
      "Senare betalning: D 1930 / K 3950 återvunna kundförluster + K 2611"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/konstaterad-kundforlust", "https://bjornlunden.com/se/bjornkoll/blogg/kundforlust-hur-bokfor-jag/"]
  },
  {
    id: "drojsmalsranta",
    title: "Dröjsmålsränta och påminnelseavgift",
    keywords: ["dröjsmålsränta", "påminnelseavgift", "förseningsersättning", "inkasso", "late fee", "reminder"],
    category: "försäljning & betalväxlar",
    explanation: "Båda är momsfria. Erhållen dröjsmålsränta = 8313; erhållen påminnelseavgift = 3591. Betald dröjsmålsränta = 8422; betald påminnelseavgift/inkasso = 6990 (avdragsgill). Skatteverkets förseningsavgifter är dock EJ avdragsgilla (6992/8423).",
    rows: [
      { account: "1930", side: "D", amount: "faktura + avgift + ränta" },
      { account: "1510", side: "K", amount: "fakturabeloppet" },
      { account: "3591", side: "K", amount: "påminnelseavgift (momsfri)" },
      { account: "8313", side: "K", amount: "dröjsmålsränta (momsfri)" }
    ],
    caveats: [
      "Betald: D 6990 (avgift) + D 8422 (ränta) / K 1930",
      "Lägg aldrig moms på påminnelseavgift/ränta på egna fakturor",
      "Lagstadgad förseningsersättning B2B: 450 kr → 3591"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/bokfora-paminnelseavgift", "https://www.bokforingstips.se/artikel/bokforing/utgifter-drojsmalsranta.aspx"]
  },
  {
    id: "valutakursdifferens",
    title: "Valutakursvinst och valutakursförlust",
    keywords: ["valutakurs", "valutakursvinst", "valutakursförlust", "eur", "usd", "exchange rate", "3960", "7960"],
    category: "försäljning & betalväxlar",
    explanation: "Fakturor i utländsk valuta bokförs till fakturadagens kurs; betalningen till betalningsdagens kurs. Realiserad differens på kundfordringar/leverantörsskulder bokförs på 3960 (vinst) / 7960 (förlust). Momsen påverkas inte av kursdifferensen.",
    rows: [
      { account: "1930", side: "D", amount: "betalning till betalningsdagens kurs" },
      { account: "1510", side: "K", amount: "fordran till fakturadagens kurs" },
      { account: "3960", side: "K", amount: "kursvinst (vid förlust: D 7960 i stället)" }
    ],
    caveats: [
      "Finansiella poster (lån, valutakonton) tar 8331/8431 — inte 3960/7960",
      "Orealiserade differenser vid bokslut: omvärdera till balansdagens kurs"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/valutakursvinster-i-rorelsen.aspx"]
  },
  {
    id: "oresavrundning",
    title: "Öresavrundning (3740)",
    keywords: ["öresavrundning", "öresutjämning", "avrundning", "rounding", "3740", "roundoff"],
    category: "försäljning & betalväxlar",
    explanation: "När fakturatotalen avrundas till hela kronor bokförs differensen på 3740 — kredit vid avrundning uppåt, debet nedåt. Momsen beräknas alltid på det oavrundade beloppet. Resultatpåverkande men momsfritt.",
    rows: [
      { account: "1510", side: "D", amount: "avrundat totalbelopp" },
      { account: "3001", side: "K", amount: "netto" },
      { account: "2611", side: "K", amount: "exakt moms (oavrundad)" },
      { account: "3740", side: "K", amount: "öresdifferensen (K uppåt / D nedåt)" }
    ],
    caveats: [
      "Standardkonto för öresavrundning är 3740",
      "Boka 1–99 öres betalningsdifferenser mot avrundningskontot"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/oresutjamning"]
  },

  // ───────────────────────── MOMS ─────────────────────────
  {
    id: "momsredovisning",
    title: "Momsredovisning — omföring till 2650 och betalning via skattekontot",
    keywords: ["momsredovisning", "momsavstämning", "momsdeklaration", "2650", "1650", "vat settlement", "momsrapport"],
    category: "moms",
    explanation: "Vid momsperiodens slut nollställs samtliga momskonton och nettot omförs till 2650 (skuld) eller 1650 Momsfordran (vid överskjutande ingående moms). Betalningen går via skattekontot 1630. Momsavslutsfunktionen i bokföringsprogrammet gör normalt omföringen automatiskt.",
    rows: [
      { account: "2611", side: "D", amount: "utgående moms 25 % (nollställs; även 2621/2631/2614/2615)" },
      { account: "2641", side: "K", amount: "ingående moms (nollställs; även 2645)" },
      { account: "2650", side: "K", amount: "nettoskuld (vid fordran: D 1650 i stället)" }
    ],
    caveats: [
      "Betalning: D 1630 / K 1930, sedan dragningen D 2650 / K 1630",
      "Återbetalning: insättning D 1630 / K 1650, utbetalning D 1930 / K 1630",
      "Kontrollera att ALLA momskonton är exakt 0 efter omföringen; öresdiff mot deklarationen (hela kronor) → 3740",
      "HELÅRSMOMS-FÄLLAN: utan EU-handel lämnas deklarationen i samband med inkomstdeklarationen — men KÖP av tjänster med omvänd skattskyldighet (art 196: Google/Apple/Adobe-typ, ruta 21/22) räknas som EU-handel → deadline blir 26:e i ANDRA månaden efter beskattningsåret (SFL 26:33a-b). Import från icke-EU (Norge) triggar det INTE",
      "Missad helårsdeadline med nettofordran: förseningsavgift max 625 kr, inget skattetillägg (ingen skatt undandragen) — lämna omgående och begär befrielse",
      "Enskild firma: 2012 i stället för 1630"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/moms-pa-skattekonto", "https://www.bokforingstips.se/artikel/bokforing/momsrapport.aspx"]
  },

  // ───────────────────────── UTRIKESHANDEL & MOMS ─────────────────────────
  // Verifierad 26xx-karta (BAS 2015+): 2614 = beräknad utgående moms omvänd
  // skattskyldighet UTLANDET (EU-varor + EU-tjänster + tjänster utanför EU,
  // ruta 30) · 2615 = utgående moms IMPORT av varor (ruta 60) · 2617/2647 =
  // omvänd skattskyldighet I SVERIGE (bygg/skrot/elektronik, ruta 30/48) ·
  // 2645 = beräknad ingående moms utlandet (ruta 48).
  {
    id: "import-varor",
    title: "Import av vara (maskin) från land utanför EU — t.ex. Norge",
    keywords: ["import", "importmoms", "norge", "maskin import", "tullvärde", "monetärt tullvärde", "4545", "2615", "utanför eu", "usa", "uk"],
    category: "utrikeshandel & moms",
    explanation: "Norge är UTANFÖR EU. Momsregistrerade betalar inte importmoms till Tullverket — den beräknas själv och redovisas till Skatteverket (netto noll vid full avdragsrätt). Den norska fakturan är utan moms och bokförs brutto direkt på tillgångskontot (maskin: 1210/1220). Beskattningsunderlaget = monetärt tullvärde (tullräkningens SEK-värde) + tull + bikostnader — det bokförs som en ren deklarationskonstruktion via 4545/4549 som nettar noll.",
    rows: [
      { account: "4545", side: "D", amount: "beskattningsunderlaget (monetärt tullvärde + tull + bikostnader)", description: "→ ruta 50" },
      { account: "4549", side: "K", amount: "samma belopp", description: "Motkonto — nettar noll (alt 4599)" },
      { account: "2615", side: "K", amount: "25 % av underlaget", description: "Utgående importmoms → ruta 60" },
      { account: "2645", side: "D", amount: "samma belopp", description: "Beräknad ingående moms → ruta 48" }
    ],
    caveats: [
      "Själva leverantörsfakturan bokas separat: D 1210/1220 (maskin, aktiveras) / K 2440 — 4545 dubblerar INTE kostnaden",
      "Tull ingår i maskinens anskaffningsvärde (D 1220), inte i kostnadskonto; med styrkt norskt/EES-ursprung är tullen ofta 0 % — fr.o.m. 2026 krävs ursprungsdeklaration på faktura eller EUR.1 (EUR-MED slopat)",
      "TVÅ kurser: bokföringen använder fakturadagens kurs, ruta 50 använder Tullverkets fastställda tullkurs — mismatch mellan 1220-belopp och 4545-belopp är normalt och korrekt",
      "12 %/6 % import: 2625/2635 (ruta 61/62). Ej momsregistrerad: momsen betalas till Tullverket och läggs i anskaffningsvärdet"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/importmoms", "https://support.fortnox.se/produkthjalp/bokforing/redovisa-importmoms-till-skatteverket", "https://www.tullverket.se/foretag/internationellhandel/importeravaror/omtullarochavgifter/importmoms.4.7df61c5915510cfe9e7ec44.html"]
  },
  {
    id: "import-speditor",
    title: "Speditörsfakturan vid import (DHL/Schenker) — tull, frakt, förtullning",
    keywords: ["speditör", "dhl", "schenker", "förtullningsavgift", "tull faktura", "freight forwarder", "fraktfaktura import"],
    category: "utrikeshandel & moms",
    explanation: "Speditörsfakturan blandar tre momsslag: tull (utlägg utan moms — in i varans anskaffningsvärde), speditörens egen tjänst/förtullningsavgift (svensk 25 % moms) och frakt (momsfri hos speditören om den ingår i importbeskattningsunderlaget). Kontera rad för rad efter fakturans momsspecifikation.",
    rows: [
      { account: "1220", side: "D", amount: "tull (del av anskaffningsvärdet; 5720 om lagervara)" },
      { account: "1220", side: "D", amount: "frakt (aktiveras för maskin; 5710 för varor)" },
      { account: "6991", side: "D", amount: "förtullningsavgift netto" },
      { account: "2641", side: "D", amount: "moms endast på speditörens momspliktiga delar" },
      { account: "2440", side: "K", amount: "fakturans totalbelopp" }
    ],
    caveats: [
      "Tull är ALDRIG avdragsgill moms — den ingår i stället i importmomsens beskattningsunderlag",
      "Utländsk speditör utan svensk moms: omvänd skattskyldighet på tjänstedelen (4531 + 2614/2645) om frakten inte är momsfri via import-undantaget"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/frakt-och-transport.aspx"]
  },
  {
    id: "import-tjanst",
    title: "Inköp av tjänst från land utanför EU (konsult, mjukvara)",
    keywords: ["tjänsteimport", "konsult usa", "saas utanför eu", "reverse charge services", "4531", "ruta 22", "huvudregeln"],
    category: "utrikeshandel & moms",
    explanation: "B2B-tjänster beskattas enligt huvudregeln där köparen finns — svensk köpare beräknar själv 25 % moms. Konto 2614 (INTE 2615 — det är bara för varuimport). Ingen tull, Tullverket är inte inblandat för tjänster.",
    rows: [
      { account: "6550", side: "D", amount: "kostnaden (kostnadskonto efter art)" },
      { account: "2440", side: "K", amount: "fakturabeloppet" },
      { account: "4531", side: "D", amount: "samma belopp", description: "→ ruta 22" },
      { account: "4599", side: "K", amount: "samma belopp", description: "Justering — nettar noll" },
      { account: "2614", side: "K", amount: "25 % beräknad utgående", description: "→ ruta 30" },
      { account: "2645", side: "D", amount: "samma belopp", description: "→ ruta 48" }
    ],
    caveats: [
      "Minimivariant utan 4599: bokför kostnaden direkt på 4531",
      "Undantag från huvudregeln: fastighetstjänster, persontransport, restaurang, evenemang — beskattas där de utförs"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/inkop-tjanster-import.aspx"]
  },
  {
    id: "eu-inkop-varor",
    title: "Inköp av varor från annat EU-land (unionsinternt förvärv)",
    keywords: ["eu-inköp", "unionsinternt förvärv", "4515", "ruta 20", "eu goods", "tyskland", "vat-nummer"],
    category: "utrikeshandel & moms",
    explanation: "Lämna ditt VAT-nummer till EU-säljaren → faktura utan moms; beräkna själv svensk moms (förvärvsmoms) med varans svenska momssats. Kräver giltiga VAT-nummer båda håll (kontrollera i VIES). OBS: sedan BAS 2015 är utgående kontot 2614 — äldre guider som säger 2615 för EU-varor är föråldrade.",
    rows: [
      { account: "4515", side: "D", amount: "fakturabeloppet (25 %-varor; 4516=12 %, 4517=6 %)", description: "→ ruta 20" },
      { account: "2440", side: "K", amount: "samma belopp" },
      { account: "2614", side: "K", amount: "25 % beräknad utgående", description: "→ ruta 30" },
      { account: "2645", side: "D", amount: "samma belopp", description: "→ ruta 48" }
    ],
    caveats: [
      "Utan åberopat VAT-nummer debiterar säljaren sitt lands moms — den är INTE avdragsgill i Sverige (återkrävs via EU-återbetalning)",
      "Valutafaktura räknas om till SEK per fakturadatum"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/inkop-varor-eu.aspx", "https://www.momsens.se/eu-moms-konton-2614-2615-och-2645"]
  },
  {
    id: "eu-inkop-tjanster",
    title: "Inköp av tjänster från annat EU-land (Google, Meta, SaaS)",
    keywords: ["eu-tjänster", "google ads", "meta", "facebook", "saas eu", "4535", "ruta 21", "irland"],
    category: "utrikeshandel & moms",
    explanation: "Huvudregeln: tjänsten beskattas i Sverige, köparen redovisar momsen. Klassikerna är Google Ads/Meta/AWS/annonser från Irland. Samma 2614/2645 som EU-varor — skillnaden är inköpskontot (4535) och rutan (21).",
    rows: [
      { account: "6550", side: "D", amount: "kostnaden (kostnadskonto efter art, t.ex. 5910 annonsering)" },
      { account: "2440", side: "K", amount: "fakturabeloppet" },
      { account: "4535", side: "D", amount: "samma belopp", description: "→ ruta 21" },
      { account: "4599", side: "K", amount: "samma belopp", description: "nettar noll" },
      { account: "2614", side: "K", amount: "25 % beräknad utgående", description: "→ ruta 30" },
      { account: "2645", side: "D", amount: "samma belopp", description: "→ ruta 48" }
    ],
    caveats: [
      "Ditt VAT-nummer måste vara registrerat hos leverantören, annars debiterar de irländsk/annan moms som inte får lyftas",
      "Vanliga SaaS-leverantörer (OpenAI, Anthropic, Google, Meta m.fl.) fakturerar enligt detta mönster"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/inkop-tjanster-eu.aspx"]
  },
  {
    id: "omvand-byggmoms-kop",
    title: "Omvänd byggmoms — köpa byggtjänster",
    keywords: ["byggmoms", "omvänd skattskyldighet bygg", "byggtjänster", "underentreprenör", "4425", "2617", "2647", "ruta 24"],
    category: "utrikeshandel & moms",
    explanation: "Gäller när byggtjänster säljs till köpare som själv MER ÄN TILLFÄLLIGT säljer byggtjänster (eller vidaresäljer till sådan). Omfattar mark/grund, bygg/anläggning, installationer (el, VVS), slutbehandling, byggstädning och uthyrning av byggarbetskraft/maskin med förare. Säljarens faktura utan moms; köparen beräknar 25 % på inhemska RC-kontona 2617/2647.",
    rows: [
      { account: "4425", side: "D", amount: "fakturabeloppet", description: "Inköpta tjänster Sverige omvänd skattskyldighet → ruta 24" },
      { account: "2440", side: "K", amount: "samma belopp" },
      { account: "2617", side: "K", amount: "25 % beräknad utgående", description: "→ ruta 30" },
      { account: "2647", side: "D", amount: "samma belopp", description: "→ ruta 48" }
    ],
    caveats: [
      "Ingår material i tjänsten: omvänd moms på HELA beloppet. Ren materialförsäljning utan tjänst: vanlig moms",
      "Gäller EJ: arkitekt/projektering, fastighetsskötsel, grönyteskötsel, maskinuthyrning utan förare",
      "Vissa programguider visar 2614/2644 — BAS-korrekt för INHEMSK omvänd moms är 2617/2647 (2644 är utmönstrat)",
      "Fakturerar underentreprenören moms fast RC gällde: momsen är felaktigt debiterad och får INTE lyftas — begär kreditfaktura"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/sarskildamomsregler/byggverksamhet/omvandbetalningsskyldighetinombyggsektorn.4.47eb30f51122b1aaad28000545.html", "https://www.bokforingstips.se/artikel/bokforing/inkop-byggtjanster.aspx"]
  },
  {
    id: "omvand-byggmoms-salj",
    title: "Omvänd byggmoms — sälja byggtjänster (fakturera utan moms)",
    keywords: ["sälja byggtjänst", "fakturera bygg", "3231", "ruta 41", "omvänd betalningsskyldighet", "byggföretag faktura"],
    category: "utrikeshandel & moms",
    explanation: "Uppfyller kunden köpartestet (säljer själv byggtjänster mer än tillfälligt) fakturerar du UTAN moms. Fakturan MÅSTE innehålla texten 'omvänd betalningsskyldighet' och köparens VAT-nummer, inget momsbelopp. Intäkten på 3231.",
    rows: [
      { account: "1510", side: "D", amount: "fakturabeloppet (ingen moms)" },
      { account: "3231", side: "K", amount: "samma belopp", description: "Försäljning byggsektorn omvänd skattskyldighet → ruta 41" }
    ],
    caveats: [
      "Full avdragsrätt för egen ingående moms kvarstår trots momsfri försäljning",
      "Kund som INTE är byggföretag (restaurang, butik, privatperson): vanlig 25 % moms",
      "Uthyrning av byggarbetskraft till byggföretag följer samma regel"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/omvand-byggmoms"]
  },
  {
    id: "inhemsk-omvand-ovrig",
    title: "Inhemsk omvänd moms: skrot, mobiler/datorer >100k, guld, utsläppsrätter",
    keywords: ["metallskrot", "skrot", "mobiltelefoner", "bärbara datorer", "100 000", "utsläppsrätter", "guld", "4415", "ruta 23"],
    category: "utrikeshandel & moms",
    explanation: "Omvänd skattskyldighet mellan svenska momsregistrerade företag gäller: metallskrot/batterier; mobiltelefoner, IC-kretsar, spelkonsoler, pekdatorer och bärbara datorer NÄR fakturans underlag för dessa varor överstiger 100 000 kr; utsläppsrätter; guldmaterial ≥325/1000. Köparen beräknar momsen på 2617/2647.",
    rows: [
      { account: "4415", side: "D", amount: "fakturabeloppet", description: "Inköpta varor Sverige omvänd skattskyldighet → ruta 23 (tjänster: 4425 → ruta 24)" },
      { account: "2440", side: "K", amount: "samma belopp" },
      { account: "2617", side: "K", amount: "25 % beräknad utgående", description: "→ ruta 30" },
      { account: "2647", side: "D", amount: "samma belopp", description: "→ ruta 48" }
    ],
    caveats: [
      "Elektroniktröskeln bedöms PER FAKTURA och bara på de listade varorna — under 100 000 kr: vanlig moms",
      "Samma mönster för köp från utländsk säljare av varor som redan finns i Sverige (ej momsregistrerad här)"
    ],
    sources: ["https://www.skatteverket.se/foretagochorganisationer/moms/sarskildamomsregler/omvandskattskyldighet.4.47eb30f51122b1aaad28000258292.html"]
  },
  {
    id: "eu-forsaljning-varor",
    title: "Sälja varor till annat EU-land B2B (momsfritt)",
    keywords: ["eu-försäljning", "sälja varor eu", "3108", "ruta 35", "periodisk sammanställning", "vies", "momsfri försäljning"],
    category: "utrikeshandel & moms",
    explanation: "Momsfri om (1) köparen har giltigt VAT-nummer (validera i VIES) och (2) varan transporteras till annat EU-land (spara fraktbevis). Faktura med köparens VAT-nummer + 'omvänd betalningsskyldighet'. OBS officiella BAS: 3108 = momsfri EU-försäljning, 3106 = momsPLIKTIG — vissa program byter; kontrollera momskoden, inte bara numret.",
    rows: [
      { account: "1510", side: "D", amount: "fakturabeloppet (ingen moms)" },
      { account: "3108", side: "K", amount: "samma belopp", description: "→ ruta 35" }
    ],
    caveats: [
      "Periodisk sammanställning MÅNADSVIS per köpares VAT-nummer (e-tjänst senast 25:e); försening = 1 250 kr/period",
      "Saknas VAT-nummer eller transportbevis: svensk moms ska debiteras",
      "Frakt på fakturan: 3521 Fakturerade frakter EU"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/varuforsaljning-eu.aspx"]
  },
  {
    id: "eu-forsaljning-tjanster",
    title: "Sälja tjänster till näringsidkare i annat EU-land",
    keywords: ["sälja tjänster eu", "3308", "ruta 39", "huvudregeln försäljning", "konsulttjänst eu"],
    category: "utrikeshandel & moms",
    explanation: "Huvudregeln: tjänsten beskattas hos köparen — fakturera utan moms med köparens VAT-nummer + 'omvänd betalningsskyldighet'. Intäkt på 3308, ruta 39, periodisk sammanställning (kvartalsvis för tjänster).",
    rows: [
      { account: "1510", side: "D", amount: "fakturabeloppet (ingen moms)" },
      { account: "3308", side: "K", amount: "samma belopp", description: "→ ruta 39" }
    ],
    caveats: [
      "B2C-tjänster inom EU: normalt SVENSK moms (utom TBE/digitala tjänster — se OSS)",
      "Undantagsregler (fastighet, event, persontransport) kan flytta beskattningen"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/tjansteforsaljning-eu.aspx"]
  },
  {
    id: "export-varor",
    title: "Export av varor utanför EU (inkl. Norge)",
    keywords: ["export", "sälja till norge", "3105", "ruta 36", "utförselbevis", "tredjeland", "uk", "usa försäljning"],
    category: "utrikeshandel & moms",
    explanation: "Varor som levereras utanför EU är momsfri export — oavsett om köparen är företag eller privatperson. Norge räknas alltid som export trots EES. Kräver exportdeklaration till Tullverket och sparat utförselbevis.",
    rows: [
      { account: "1510", side: "D", amount: "fakturabeloppet (ingen moms)" },
      { account: "3105", side: "K", amount: "samma belopp", description: "→ ruta 36" }
    ],
    caveats: [
      "Kan exporten inte styrkas med tullhandlingar riskeras svensk moms i efterhand",
      "Ingen periodisk sammanställning för export",
      "Tjänster till kund utanför EU: 3305 → ruta 40 i stället"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/varuforsaljning-export.aspx"]
  },
  {
    id: "oss-distansforsaljning",
    title: "EU-distansförsäljning B2C + OSS (varor och digitala tjänster)",
    keywords: ["oss", "one stop shop", "distansförsäljning", "e-handel eu", "10 000 euro", "b2c eu", "webshop utomlands"],
    category: "utrikeshandel & moms",
    explanation: "Försäljning till privatpersoner i andra EU-länder beskattas i kundens land när din totala EU-distansförsäljning (varor + digitala TBE-tjänster) överstiger 10 000 EUR (99 680 kr) per år. Över tröskeln: registrera OSS hos Skatteverket och redovisa destinationsländernas moms kvartalsvis — i stället för momsregistrering i varje land. Bokför per land: eget intäktskonto + eget utgående moms-konto (BAS saknar fördefinierade OSS-konton).",
    rows: [
      { account: "1510", side: "D", amount: "brutto (kundens lands moms inkluderad)" },
      { account: "3111", side: "K", amount: "netto", description: "Eget konto per land, t.ex. 'Försäljning DE 19 %'" },
      { account: "2681", side: "K", amount: "destinationslandets moms", description: "Eget skuldkonto per land (praxis 268x/2651)" }
    ],
    caveats: [
      "Under tröskeln: svensk moms som vanligt (valet är bindande tills tröskeln passeras)",
      "OSS-momsen hamnar INTE i svenska momsrutorna — separat kvartalsdeklaration i EUR (ECB-kurs sista dagen i perioden)",
      "Sammanställ OSS-underlaget via kontoanalys per land (268x-underkonton per land underlättar)",
      "Betalning av OSS-moms: D 268x / K 1930"
    ],
    sources: ["https://support.fortnox.se/produkthjalp/bokforing/oss-one-stop-shop", "https://www.skatteverket.se/foretag/moms/deklareramoms/ossredovisningavmomsenligtdesarskildaordningarna.4.5b35a6251761e691420b58e.html"]
  },
  {
    id: "voec-norge",
    title: "Sälja varor B2C till Norge (export + VOEC)",
    keywords: ["voec", "norge b2c", "norska kunder", "3000 nok", "norsk mva", "e-handel norge"],
    category: "utrikeshandel & moms",
    explanation: "Svenskt perspektiv: export, 0 % moms, 3105/ruta 36. MEN Norge kräver VOEC-registrering av utländska e-handlare som säljer varor ≤3 000 NOK/vara till norska konsumenter (när omsättningen mot Norge >50 000 NOK/år): ta ut 25 % norsk mva i kassan, redovisa kvartalsvis till Skatteetaten. Norsk mva bokförs som egen skuld — aldrig i svensk momsdeklaration.",
    rows: [
      { account: "1930", side: "D", amount: "brutto inkl norsk mva" },
      { account: "3105", side: "K", amount: "netto", description: "→ ruta 36" },
      { account: "2698", side: "K", amount: "norsk mva 25 %", description: "Eget skuldkonto (praxis, ej BAS-standard)" }
    ],
    caveats: [
      "Varor över 3 000 NOK: kunden förtullar (eller DDP) — ingen VOEC",
      "VOEC-numret ska följa försändelsen digitalt för tullfri gränspassage",
      "Livsmedel och punktskattevaror omfattas inte av VOEC"
    ],
    sources: ["https://www.grensetjansten.com/sv/foretag/handel-mellan-sverige-och-norge/voec---forenklad-momshantering-i-norge-for-utlandska-e-handlare"]
  },
  {
    id: "trepartshandel",
    title: "Trepartshandel inom EU (mellanman)",
    keywords: ["trepartshandel", "mellanman", "triangulation", "ruta 37", "ruta 38", "trepart"],
    category: "utrikeshandel & moms",
    explanation: "Tre momsregistrerade i tre EU-länder; varan går direkt från förste säljaren till slutkunden. Förenklingsregeln: svensk mellanman redovisar VARKEN utgående eller ingående moms — bara upplysning i ruta 37 (inköpet) och 38 (försäljningen). Fakturan ska ange båda VAT-numren + trepartshandel/omvänd betalningsskyldighet.",
    rows: [
      { account: "1510", side: "D", amount: "försäljningen till slutkunden" },
      { account: "3104", side: "K", amount: "samma belopp", description: "Trepartsförsäljning EU (praxiskonto) → ruta 38" }
    ],
    caveats: [
      "Mellanmannens inköp: eget konto (t.ex. 4512) → ruta 37",
      "Markeras som trepartshandel i periodiska sammanställningen",
      "Kräver att mellanmannen inte är momsregistrerad i avsändar- eller destinationslandet"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/trepartsforsaljning-eu.aspx"]
  },
  {
    id: "faktura-valuta",
    title: "Fakturera i utländsk valuta — momsen ska anges i SEK",
    keywords: ["faktura euro", "utländsk valuta", "moms sek", "växelkurs faktura", "eur faktura"],
    category: "utrikeshandel & moms",
    explanation: "Debiteras svensk moms på en faktura i utländsk valuta MÅSTE momsbeloppet anges i SEK på fakturan (kurs vid skattskyldighetens inträde; Riksbankens/ECB:s kurs). Hela verifikatet bokförs i SEK till fakturadagens kurs; SEK-momsen räknas ALDRIG om vid betalning — kursdifferensen träffar bara fordran (3960/7960).",
    rows: [
      { account: "1510", side: "D", amount: "brutto i SEK (fakturadagens kurs)" },
      { account: "3001", side: "K", amount: "netto i SEK" },
      { account: "2611", side: "K", amount: "momsen i SEK — samma belopp som anges på fakturan" }
    ],
    caveats: [
      "Momsfri EU-/exportförsäljning: inget momsbelopp att ange, men SEK-omräkning krävs ändå i bokföringen och rutorna",
      "OSS-deklarationen är undantaget: den görs i EUR"
    ],
    sources: ["https://www.skatteverket.se/foretag/drivaforetag/omrakningavvaluta/omrakningvalutaunderlopandear.4.18e1b10334ebe8bc80005322.html"]
  },
  {
    id: "momsbefrielse",
    title: "Momsbefrielse för små företag (omsättningsgräns 120 000 kr)",
    keywords: ["momsbefrielse", "momsfri", "omsättningsgräns", "120 000", "småföretag", "hobbyverksamhet"],
    category: "utrikeshandel & moms",
    explanation: "Sedan 2025: omsättning ≤120 000 kr/år (och de två föregående åren) → ingen moms alls: ingen utgående moms, INGEN avdragsrätt, inga momsdeklarationer. Alla belopp bokförs brutto utan momskonton. Frivillig momsregistrering alltid möjlig (lönar sig vid stora ingående momsbelopp).",
    rows: [
      { account: "6110", side: "D", amount: "hela beloppet INKL moms (ingen 2641)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Passeras gränsen upphör befrielsen AUTOMATISKT från den försäljning som spränger gränsen — anmäl momsregistrering direkt",
      "Fakturan ska ange att försäljningen är momsbefriad",
      "EU:s SME-ordning (2025+): svenska företag kan använda andra EU-länders gränser om total EU-omsättning ≤100 000 EUR (kräver anmälan + kvartalsrapporter)",
      "Import och omvända förvärv omfattas INTE av befrielsen"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/momsregistrering/ivissafallbehoverduinteregistreradittforetagformoms.4.3152d9ac158968eb8fd1efe.html"]
  },
  {
    id: "blandad-verksamhet",
    title: "Blandad verksamhet — delvis momsavdrag",
    keywords: ["blandad verksamhet", "delvis avdrag", "fördelningsnyckel", "omsättningsmetod", "6999", "momsfri verksamhet"],
    category: "utrikeshandel & moms",
    explanation: "Både momspliktig och momsfri verksamhet (t.ex. konsulting + momsfri vård/utbildning/lokaluthyrning): gemensamma kostnaders moms proportioneras. Efter HFD 2023 ref. 45 har företaget OVILLKORLIG rätt till omsättningsbaserad fördelningsnyckel (avrundad uppåt till helt procenttal). Ej avdragsgill del bokförs in i kostnaden eller på 6999.",
    rows: [
      { account: "6110", side: "D", amount: "kostnaden netto" },
      { account: "2641", side: "D", amount: "avdragsgill momsandel (momspliktig omsättningsandel)" },
      { account: "6999", side: "D", amount: "ej avdragsgill momsandel", description: "Ingående moms blandad verksamhet" },
      { account: "2440", side: "K", amount: "brutto" }
    ],
    caveats: [
      "Preliminär procentsats under året (föregående års utfall); slutavräkning i bokslutet",
      "Stora investeringar i blandad verksamhet: se jämkningsreglerna",
      "Kostnad HELT för momsfri del: inget avdrag alls; helt för momspliktig: fullt avdrag"
    ],
    sources: ["https://www.grantthornton.se/insikt/skattenyhet/momsavdrag-i-blandad-verksamhet-kan-alltid-beraknas-utifran-omsattningen/"]
  },
  {
    id: "jamkning",
    title: "Jämkning (justering) av moms på investeringsvaror",
    keywords: ["jämkning", "justering moms", "investeringsvaror", "korrigeringstid", "ändrad användning", "fastighet moms"],
    category: "utrikeshandel & moms",
    explanation: "Avdragen moms på investeringsvaror justeras om användningen ändras eller varan säljs inom korrigeringstiden. Trösklar: maskiner/inventarier med ingående moms ≥50 000 kr (≈200 000 kr exkl moms) — 5 år; fastigheter/ny-till-ombyggnad med moms ≥100 000 kr per år — 10 år. Årsbelopp = 1/5 resp 1/10 av ursprungsmomsen × förändringen i avdragsprocent.",
    rows: [
      { account: "6992", side: "D", amount: "jämkningsbelopp vid ÅTERBETALNING (minskat avdrag; alt tillgångens kostnadskonto)" },
      { account: "2641", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Jämkning till företagets fördel (ökat avdrag): spegelvänt — D 2641 / K kostnadskonto",
      "Jämkas årligen om användningsförändringen ≥5 procentenheter",
      "Fastighetsförsäljning: jämkningsskyldighet kan följa med köparen via jämkningshandling — rättsläget delvis under översyn, kontrollera vid fastighetsaffärer"
    ],
    sources: ["https://www.bjornlunden.se/skatt/j%C3%A4mkning-av-ing%C3%A5ende-moms__1337"]
  },
  {
    id: "frivillig-hyresmoms",
    title: "Frivillig skattskyldighet — moms på lokaluthyrning",
    keywords: ["frivillig skattskyldighet", "hyresmoms", "lokaluthyrning", "3913", "ruta 08", "hyra ut lokal"],
    category: "utrikeshandel & moms",
    explanation: "Lokaluthyrning är momsfri som utgångspunkt (utan avdragsrätt). Frivillig beskattning inträder sedan 2014 genom att helt enkelt fakturera hyran med 25 % moms (ingen ansökan). Villkor: hyresgästen använder lokalen stadigvarande i momspliktig verksamhet. Vinsten: full avdragsrätt på drift/underhåll/investeringar för lokalen.",
    rows: [
      { account: "1510", side: "D", amount: "hyra brutto" },
      { account: "3913", side: "K", amount: "hyra netto", description: "Frivilligt momspliktiga hyresintäkter → ruta 08" },
      { account: "2611", side: "K", amount: "25 % moms" }
    ],
    caveats: [
      "Gäller per lokal/yta, aldrig bostäder",
      "Hyran redovisas i ruta 08 (inte 05)",
      "Byter lokalen till momsfri hyresgäst upphör beskattningen → jämkning av investeringsmoms (10-årsregeln)"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/sarskildamomsregler/fastighetsverksamhet/uthyrningavfastighetochfrivilligskattskyldighet.4.18e1b10334ebe8bc80005741.html"]
  },
  {
    id: "vmb",
    title: "Vinstmarginalbeskattning (VMB) — begagnade varor",
    keywords: ["vmb", "vinstmarginal", "begagnat", "second hand", "bilhandel", "3211", "4211", "marginalmoms"],
    category: "utrikeshandel & moms",
    explanation: "Vid inköp av begagnade varor från privatpersoner (eller andra utan momsavdrag) inom EU för vidareförsäljning beräknas momsen på VINSTMARGINALEN: moms = marginal × 20 % (vid 25 %-sats). Normal VMB räknas per vara — förlust ger underlag 0 och får inte kvittas. Förenklad VMB (klumpköp): periodens totala marginal, förluster kvittas och negativ marginal rullas vidare.",
    rows: [
      { account: "1930", side: "D", amount: "försäljningspriset" },
      { account: "3211", side: "K", amount: "samma belopp", description: "Försäljning positiv VMB 25 %" },
      { account: "3211", side: "D", amount: "marginalmomsen (marginal × 20 %)", description: "lyfts ur intäkten" },
      { account: "2611", side: "K", amount: "samma belopp", description: "→ ruta 07 underlag, ruta 10 moms" }
    ],
    caveats: [
      "Inköpet från privatperson: D 4211 / K 1930 — ingen moms att lyfta",
      "Fakturan får INTE visa moms; texten 'vinstmarginalbeskattning för begagnade varor' krävs; köparen har ingen avdragsrätt",
      "VMB gäller INTE varor du själv importerat från land utanför EU (undantag konst/antikviteter efter SKV-beslut)",
      "VMB är frivilligt per försäljning — vanliga regler får alltid användas i stället"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/vinstmarginalbeskattning.aspx", "https://www.skatteverket.se/foretag/moms/sarskildamomsregler/vinstmarginalbeskattningavbegagnadevarormedmera.4.58d555751259e4d6616800010756.html"]
  },
  {
    id: "utlagg-vidarefakturering",
    title: "Utlägg för kunds räkning vs vidarefakturering",
    keywords: ["utlägg", "vidarefakturering", "1681", "kundens räkning", "vidaredebitera", "reskostnad kund"],
    category: "utrikeshandel & moms",
    explanation: "UTLÄGG: fakturan är ställd till KUNDEN — du förskotterar bara; ingen moms lyfts, beloppet går via balansen (1681) och vidaredebiteras krona för krona UTAN moms (kunden lyfter momsen på originalhandlingen). VIDAREFAKTURERING: du köper i EGET namn — lyft momsen, ta kostnaden, och lägg DIN tjänsts momssats på hela vidarefaktureringen (även på momsfria flygbiljetter i ett 25 %-uppdrag).",
    rows: [
      { account: "1681", side: "D", amount: "utlägget (faktura i kundens namn)", description: "Utlägg för kunder" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Vidaredebitering av utlägget: D 1510 / K 1681 — momsfri rad på kundfakturan, originalhandlingen till kunden",
      "Vidarefakturering: D kostnad + D 2641 / K 2440, sedan D 1510 / K 3590 + K 2611 (25 % på allt, även påslaget)",
      "Skatteverkets utläggskrav är strikta: betalningsansvar hos kunden, ingen marginal — annars är det vidarefakturering"
    ],
    sources: ["https://skatteverket.se/foretagochorganisationer/moms/sarskildamomsregler/utlaggochvidarefakturering.4.3aa8c78a1466c58458747aa.html"]
  },
  {
    id: "felaktig-moms",
    title: "Felaktigt debiterad moms — får inte lyftas, rättas med kreditfaktura",
    keywords: ["felaktig moms", "kreditfaktura", "ruta 49", "fel momssats", "moms på omvänd"],
    category: "utrikeshandel & moms",
    explanation: "Moms som debiterats fast den inte skulle (moms på omvänd byggtjänst, momsfri tjänst, för hög sats) är INTE ingående moms — köparen får inte dra av den trots att den står på fakturan. Säljaren är ändå betalningsskyldig (ruta 49) tills kreditfaktura utfärdats. Rättelse: kreditfaktura + ny korrekt faktura.",
    rows: [
      { account: "2440", side: "D", amount: "det felaktiga momsbeloppet (köparen backar)" },
      { account: "2641", side: "K", amount: "samma belopp", description: "felaktigt lyft moms återförs" }
    ],
    caveats: [
      "Säljarens rättelse: D 2611 / K 1510 med kreditfakturan",
      "Får köparen inte tillbaka pengarna blir beloppet kostnad i stället",
      "Kontrollera alltid omvänd skattskyldighet-fakturor INNAN momslyft — upptäckt vid revision ger skattetillägg"
    ],
    sources: ["https://bjornlunden.com/se/bjornkoll/blogg/felaktigt-debiterad-moms/"]
  },

  // ───────────────────────── PRAGMATISK HANTERING ─────────────────────────
  {
    id: "arbetsklader",
    title: "Arbetskläder (Lager 157, Dressmann...) — tre utfall",
    keywords: ["arbetskläder", "kläder", "lager 157", "dressmann", "skyddskläder", "profilkläder", "5480", "work clothes"],
    category: "pragmatisk hantering",
    explanation: "Skyddskläder/varselkläder och kläder olämpliga för privat bruk: avdragsgilla med momsavdrag (5480). 'Vanliga' kläder är skattefria för anställd ENDAST om alla fyra villkor uppfylls: arbetskläder för tjänsten + obligatoriska + enhetliga/anpassade + märkta med arbetsgivarens logotyp (logotyp ensam räcker INTE). Kläder från vanlig butik utan logga klarar aldrig testet — välj då förmånsbeskattning eller omklassa till privat. Aldrig gömma på 5480.",
    rows: [
      { account: "5480", side: "D", amount: "netto — ENDAST skyddskläder/varsel/logotypkläder", description: "Arbetskläder och skyddsmaterial" },
      { account: "2641", side: "D", amount: "moms (endast skyddskläder-kategorin)" },
      { account: "1930", side: "K", amount: "brutto" }
    ],
    caveats: [
      "Utfall B — förmån (AB): D 7384 brutto (inget momsavdrag) / K 1930 + D 7512 / K 2731 (AGA på förmånsvärdet); rapporteras i AGI",
      "Utfall C — privat: D 2893 avräkning ägare (AB) eller D 2013 eget uttag (EF) / K 1930 — ingen kostnad, ingen moms",
      "Riktiga varselkläder, skor med stålhätta, snickarbyxor: klart 5480. Jeans och sneakers: aldrig"
    ],
    sources: ["https://www.skatteverket.se/privat/skatter/arbeteochinkomst/formaner/arbetsklader.4.7459477810df5bccdd480008466.html", "https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/arbetsklader"]
  },
  {
    id: "kvitto-saknas",
    title: "Kvitto saknas — bokföringsorder räddar kostnaden, aldrig momsen",
    keywords: ["kvitto saknas", "tappat kvitto", "bokföringsorder", "egenupprättad verifikation", "missing receipt", "utan underlag"],
    category: "pragmatisk hantering",
    explanation: "Bokföringslagen tillåter egenupprättad verifikation (bokföringsorder) med: datum, belopp, motpart, syfte, varför kvittot saknas och vem som upprättat den. Kortutdrag bifogas som stöd. Nyckelregeln: INGET momsavdrag utan kvitto/faktura som visar momsen — kostnadsavdraget kan räddas, momsen aldrig. Boka därför brutto.",
    rows: [
      { account: "5460", side: "D", amount: "HELA bruttobeloppet inkl moms (rätt kostnadskonto efter art)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Be butiken om kvittokopia FÖRST — bokföringsorder är sista utvägen",
      "Upprepade saknade kvitton = röd flagga vid revision; Skatteverket kan underkänna kostnadsavdraget helt",
      "Vid tveksam affärsmässighet: 6992 (ej avdragsgill) i stället"
    ],
    sources: ["https://www.skatteverket.se/foretag/drivaforetag/bokforingochbokslut/bokforingvadkraverlagen.4.18e1b10334ebe8bc80005195.html"]
  },
  {
    id: "privat-kop-foretagskort",
    title: "Privat köp på företagskortet (oops) — 2893, aldrig kostnad",
    keywords: ["privat köp", "företagskort privat", "2893", "avräkningskonto", "förbjudet lån", "råkade betala"],
    category: "pragmatisk hantering",
    explanation: "Privat köp är ingen företagskostnad: ingen kostnad, inget momsavdrag. AB: boka mot 2893 Avräkningskonto ägare (skulder till närstående) — och reglera SNABBT: får kontot debetsaldo (fordran på ägaren) över balansdagen är det FÖRBJUDET LÅN (ABL 21 kap — skattepliktigt + potentiellt brottsligt). EF: helt odramatiskt eget uttag.",
    rows: [
      { account: "2893", side: "D", amount: "det privata köpet (AB; EF: 2013)" },
      { account: "1930", side: "K", amount: "samma belopp (eller 2890 vid kortköp)" }
    ],
    caveats: [
      "Reglera via nettolöneavdrag på nästa lön (K 2893 i lönekörningen) eller swish in (D 1930 / K 2893)",
      "1680 fordran på ägare förekommer men signalerar just det förbjudna lånet — 2893 är konventionen",
      "Stäm av 2893 varje månad; ALDRIG fordran på ägaren kvar vid bokslut"
    ],
    sources: ["https://blogg.pwc.se/foretagarbloggen/avrakningskonto", "https://www.bokforingstips.se/artikel/bokforing/forbjudna-lan.aspx"]
  },
  {
    id: "blandat-kvitto",
    title: "Blandat kvitto (företag + privat på samma köp)",
    keywords: ["blandat kvitto", "delat köp", "biltema privat", "split receipt", "proportionera moms"],
    category: "pragmatisk hantering",
    explanation: "Dela verifikationen: företagsraderna som kostnad med sin momsandel, privatraderna till avräkning/eget uttag UTAN moms. Momsen proportioneras per rad (inte schablon vid blandade momssatser). Markera på kvittot vilka rader som är företag.",
    rows: [
      { account: "5460", side: "D", amount: "företagsdelen netto" },
      { account: "2641", side: "D", amount: "moms på företagsdelen" },
      { account: "2893", side: "D", amount: "privatdelen BRUTTO (AB; EF: 2013)" },
      { account: "1930", side: "K", amount: "kvittots totalbelopp" }
    ],
    caveats: [
      "Återkommande blandkostnader (mobilabonnemang): skälig dokumenterad fördelningsnyckel accepteras",
      "Odokumenterad split ser ut som slarv — anteckna grunden på verifikationen"
    ],
    sources: ["https://www.bolageriet.se/artiklar/bokfora-egna-uttag-och-insattningar-korrekt"]
  },
  {
    id: "obs-konto",
    title: "Oklar transaktion — parkera på OBS-kontot (2999) och utred",
    keywords: ["obs-konto", "oklar transaktion", "2999", "observationskonto", "vet inte vad det är", "suspense"],
    category: "pragmatisk hantering",
    explanation: "Löpande bokföring får inte vänta på utredning — boka oklara poster direkt på OBS-kontot 2999 (BAS reserverade konto), utred, och omför till rätt konto när underlaget hittats. Momsavdraget tas först vid upplösningen. OBS-kontot ska nollställas löpande och MÅSTE vara tomt vid bokslut.",
    rows: [
      { account: "2999", side: "D", amount: "okänd utbetalning (parkering)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Upplösning: D rätt kostnadskonto + D 2641 (om underlag med moms) / K 2999",
      "Parkering är inte soptunna — varje post ska ha utredningsplan",
      "Kvar vid bokslut: 6992 (kostnad utan avdrag) eller 2893 om sannolikt privat; kvarstående saldo kräver upplysning"
    ],
    sources: ["https://www.faronline.se/dokument/rattserien/redovisa-ratt/o/rr_observationskontoobskonto/"]
  },
  {
    id: "ej-avdragsgill-ventil",
    title: "6992 som säkerhetsventil — hellre ej avdragsgill än fel avdrag",
    keywords: ["ej avdragsgill", "6992", "tveksamt avdrag", "säkerhetsventil", "gränsfall", "ink2 4.3"],
    category: "pragmatisk hantering",
    explanation: "Vid tveksam avdragsrätt bokar den försiktiga konsulten kostnaden på 6992 UTAN momsavdrag och återlägger i INK2 4.3c. Kostar ~20,6 % bolagsskatt på beloppet — ett underkänt avdrag kostar samma sak PLUS skattetillägg (40 % av skatten) plus utredning. Asymmetrin gör försiktighet billig. Bokföringen är transparent; bara skatteeffekten neutraliseras.",
    rows: [
      { account: "6992", side: "D", amount: "hela beloppet inkl moms (ej avdragsgill → momsen följer med)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Smart vid: gränsfall (representation över schablon, gåvor, otydligt affärssyfte), småbelopp där utredning kostar mer än skattevinsten",
      "Slöseri vid: klart avdragsgilla kostnader — slentrian-6992 kastar bort legitima avdrag och moms",
      "EF: motsvarande justering i NE-bilagan"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/ej-avdragsgilla-kostnader.aspx"]
  },
  {
    id: "boter",
    title: "Böter, p-bot, skattetillägg — alltid ej avdragsgilla (och förmånsfällan)",
    keywords: ["böter", "parkeringsböter", "p-bot", "felparkering", "skattetillägg", "vite", "förseningsavgift skatteverket"],
    category: "pragmatisk hantering",
    explanation: "Böter, viten, skattetillägg och Skatteverkets förseningsavgifter är ALLTID ej avdragsgilla (6992; kostnadsränta skattekonto 8423). FÄLLAN: p-bot som anställd/ägare får på tjänsteresa och som bolaget betalar ÄR en skattepliktig förmån för föraren — inget tjänsteresa-undantag finns. Då blir kostnaden avdragsgill som lönekostnad (7389) men AGA tillkommer.",
    rows: [
      { account: "6992", side: "D", amount: "boten (företagets egen, ingen utpekad förare)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Utpekad förare, bolaget betalar: D 7389 + D 7512/K 2731 (förmån + AGA) — eller låt föraren återbetala (K 2893/2820) så uppstår ingen förmån",
      "EF: p-bot är eget uttag (D 2013), aldrig kostnad",
      "Blanda inte ihop med leverantörers påminnelseavgifter/dröjsmålsräntor — de ÄR avdragsgilla (6990/8422)"
    ],
    sources: ["https://bjornlunden.com/se/bjornkoll/blogg/bokfora-parkeringsboter-felparkeringsavgifter"]
  },
  {
    id: "agare-utlagg",
    title: "Ägaren betalade företagskostnad privat (utlägg)",
    keywords: ["eget utlägg", "privat betalt", "utlägg ägare", "2893", "2018", "ersättning utlägg"],
    category: "pragmatisk hantering",
    explanation: "Helt oproblematiskt och skattefritt: bolaget får kostnaden OCH momsavdraget, ägaren får en fordran som regleras när som helst. Kravet: originalkvittot blir bolagets verifikation. AB: K 2893. EF: K 2018 egen insättning.",
    rows: [
      { account: "6110", side: "D", amount: "netto (rätt kostnadskonto)" },
      { account: "2641", side: "D", amount: "moms (kvittot måste visa momsen)" },
      { account: "2893", side: "K", amount: "brutto — skuld till ägaren (EF: 2018)" }
    ],
    caveats: [
      "Återbetalning: D 2893 / K 1930 — skattefri, ingen AGI",
      "Anställdas (icke-ägares) utlägg: K 2820 Skulder till anställda i stället",
      "Förenklad faktura räcker som momsunderlag under 4 000 kr"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/eget-utlagg.aspx"]
  },
  {
    id: "gamla-kvitton",
    title: "Gamla obokförda kvitton hittade (tidigare period/år)",
    keywords: ["gamla kvitton", "sent kvitto", "förra året", "missad faktura", "rättelse moms", "efterbokning"],
    category: "pragmatisk hantering",
    explanation: "Trappan: (1) året öppet → boka i senaste öppna månaden; (2) månaderna låsta, bokslut ej klart → öppna senaste perioden; (3) året stängt → boka i INNEVARANDE år med hänvisning ('avser kvitto 2025-xx, funnet 2026-xx'). Småbelopp: momsen tas i innevarande period. Väsentliga belopp där momsen redan deklarerats: rättelse av den ursprungliga momsdeklarationen (självrättelse OK 6 år bakåt, ingen påföljd).",
    rows: [
      { account: "5460", side: "D", amount: "netto (litet belopp, innevarande period)" },
      { account: "2641", side: "D", amount: "momsen (tas nu)" },
      { account: "2893", side: "K", amount: "brutto (om ägaren lade ut; annars 1930)" }
    ],
    caveats: [
      "ALDRIG backdatera verifikationer — boka framåt med hänvisning bakåt",
      "Missad ingående moms är till din fördel — Skatteverket nekar aldrig självrättelse som ger tillbaka moms",
      "Väsentligt fel i fel år: begär omprövning av inkomstdeklarationen också"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/deklareramoms/rattaenmomsdeklaration.4.3684199413c956649b552c4.html"]
  },
  {
    id: "konsult-metaregler",
    title: "Konsultens meta-regler — pragmatisk men försvarbar bokföring",
    keywords: ["väsentlighet", "god redovisningssed", "hur tänker revisorn", "pragmatisk", "accountant judgment", "gråzon"],
    category: "pragmatisk hantering",
    explanation: "Så tänker en erfaren redovisningskonsult om stökiga poster: (1) Väsentlighet — småbelopp hanteras pragmatiskt, stora belopp får full behandling. (2) Dokumentera bedömningen på verifikationen ('bedömt 60 % företag pga X') — dokumenterad pragmatism är försvarbar, odokumenterad ser ut som slarv. (3) Hellre 6992 utan momsavdrag än ett underkänt avdrag med 40 % skattetillägg. (4) Förmånsbeskatta hellre än dölja — redovisad förmån är laglig och slutgiltig, dold privat kostnad är oriktig uppgift. (5) Aldrig radera — alltid rätta med hänvisning. (6) OBS-kontot tomt vid bokslut. (7) Aldrig fordran på ägaren över balansdagen (förbjudet lån). (8) Ingen moms utan underlag — kostnaden kan räddas med bokföringsorder, momsen aldrig.",
    rows: [],
    caveats: [
      "Dessa regler är varför 'jag löser det' från en riktig konsult betyder omklassning/förmån/6992 — aldrig gömma",
      "Se guiderna: arbetsklader, kvitto-saknas, privat-kop-foretagskort, blandat-kvitto, obs-konto, ej-avdragsgill-ventil, boter, gamla-kvitton"
    ],
    sources: ["https://www.faronline.se/dokument/rattserien/redovisa-ratt/o/rr_observationskontoobskonto/", "https://www.bokforingstips.se/artikel/bokforing/ej-avdragsgilla-kostnader.aspx"]
  },

  // ───────────────────────── PERIODISERING & BOKSLUT ─────────────────────────
  {
    id: "forutbetalda-kostnader",
    title: "Förutbetalda kostnader (17xx) — försäkring, hyra i förskott",
    keywords: ["förutbetald kostnad", "periodisering", "interimsfordran", "prepaid", "1730", "1710", "årsförsäkring"],
    category: "periodisering & bokslut",
    explanation: "Kostnader betalda i förskott periodiseras så att bara den förbrukade delen belastar året; resten läggs som tillgång i kontogrupp 17 (1710 hyra, 1730 försäkring, 1790 övrigt). Momsen periodiseras INTE — den lyfts helt när fakturan bokförs.",
    rows: [
      { account: "6310", side: "D", amount: "årets andel av premien" },
      { account: "1730", side: "D", amount: "nästa års andel", description: "Förutbetalda försäkringspremier" },
      { account: "2440", side: "K", amount: "hela fakturan" }
    ],
    caveats: [
      "Återföring nästa år: D 6310 / K 1730",
      "K2: poster under 5 000 kr behöver inte periodiseras (väsentlighetsregeln)",
      "Alltid exklusive moms; specificera i bokslutsbilaga"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/forutbetalda-kostnader.aspx"]
  },
  {
    id: "upplupna-kostnader-intakter",
    title: "Upplupna kostnader (2990) och upplupna intäkter (1790)",
    keywords: ["upplupen kostnad", "upplupen intäkt", "interimsskuld", "accrued", "2990", "revision", "ej fakturerat"],
    category: "periodisering & bokslut",
    explanation: "Upplupna kostnader = förbrukat under året utan faktura (revisionsarvode, upplupen ränta). Upplupna intäkter = utfört men ej fakturerat. Båda bokförs exklusive moms; momsen redovisas först när fakturan kommer/ställs ut.",
    rows: [
      { account: "6420", side: "D", amount: "beräknad kostnad (ex. revisionsarvode)" },
      { account: "2990", side: "K", amount: "samma belopp", description: "Upplupna kostnader" }
    ],
    caveats: [
      "Återföring nästa år: D 2990 / K kostnadskontot; verkliga fakturan bokförs sedan som vanligt",
      "Upplupen intäkt: D 1790 / K 3499 (ingen moms); pågående uppdrag K3: 1620",
      "Upplupna löner/semester har egna konton (2910/2920)"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/upplupna-kostnader", "https://www.bokforingstips.se/artikel/bokforing/upplupna-intakter.aspx"]
  },
  {
    id: "forutbetalda-intakter",
    title: "Förutbetalda intäkter (2970) — förskottsfakturering",
    keywords: ["förutbetald intäkt", "förskott", "deferred revenue", "abonnemang", "2970", "unearned"],
    category: "periodisering & bokslut",
    explanation: "Fakturerat i förskott där leveransen sker nästa år skuldförs som förutbetald intäkt (2970), exkl moms — momsen på förskottsfakturan är redan redovisad och skjuts inte fram.",
    rows: [
      { account: "3001", side: "D", amount: "netto (lyfts ur årets intäkter)" },
      { account: "2970", side: "K", amount: "samma belopp", description: "Förutbetalda intäkter" }
    ],
    caveats: [
      "Återföring vid leverans: D 2970 / K 3001",
      "Hyresintäkter i förskott: 2971; rena kundförskott utan faktura: 2420"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/forutbetalda-intakter.aspx"]
  },
  {
    id: "periodiseringsfond",
    title: "Periodiseringsfond — avsättning och återföring",
    keywords: ["periodiseringsfond", "obeskattade reserver", "8811", "8819", "2110", "tax allocation", "schablonintäkt"],
    category: "periodisering & bokslut",
    explanation: "AB får sätta av högst 25 % av skattemässigt resultat (EF: 30 %, bokförs ej i EF). Återförs senast sjätte året, äldst först. AB tar upp schablonintäkt på fondernas ingående saldo: 2,55 % beskattningsår 2026 (1,96 % för 2025) — den bokförs INTE, endast skattejustering i INK2.",
    rows: [
      { account: "8811", side: "D", amount: "avsättningen (max 25 % av skattemässigt resultat, AB)" },
      { account: "2126", side: "K", amount: "samma belopp", description: "Ett konto per avsättningsår (2110–2129)" }
    ],
    caveats: [
      "Återföring: D 21xx / K 8819",
      "Kräver motsvarande avdrag i deklarationen (kopplat område)",
      "Namnge underkonto per år (t.ex. 2126 = fond 2026)"
    ],
    sources: ["https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/aktiebolag/periodiseringsfond.4.4887341d16e1e2b8ddf30e.html"]
  },
  {
    id: "skatt-arets-resultat",
    title: "Skatt på årets resultat och resultatdisposition",
    keywords: ["bolagsskatt", "skatt", "årets resultat", "8910", "8999", "2099", "resultatdisposition", "corporate tax"],
    category: "periodisering & bokslut",
    explanation: "Bolagsskatten 20,6 % (2026) på det SKATTEMÄSSIGA resultatet bokförs som sista kostnad; därefter nollställs resultaträkningen mot eget kapital. Nästa år omförs 2099 → 2098 → 2091 enligt stämmans beslut.",
    rows: [
      { account: "8910", side: "D", amount: "beräknad skatt (20,6 % × skattemässigt resultat)" },
      { account: "2512", side: "K", amount: "samma belopp", description: "Beräknad inkomstskatt (alt 2510)" }
    ],
    caveats: [
      "Årets resultat (sista verifikatet): D 8999 / K 2099 vid vinst; omvänt vid förlust",
      "Nästa år: D 2099 / K 2098; efter stämma: D 2098 / K 2091 (+ K 2898 för beslutad utdelning)",
      "Slutlig skatt regleras via 1630 mot 2512; differens mot preliminär → 8910/8920",
      "Sällan exakt 20,6 % av BOKFÖRT resultat (ej avdragsgillt, periodiseringsfonder, schablonintäkt justerar)"
    ],
    sources: ["https://www.arsredovisning-online.se/artiklar/bokfora-skatt-och-arets-resultat/", "https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/slutlig-skatt"]
  },
  {
    id: "kontantmetoden-bokslut",
    title: "Kontantmetoden (bokslutsmetoden) och årsskiftet",
    keywords: ["kontantmetoden", "bokslutsmetoden", "faktureringsmetoden", "cash method", "obetalda fakturor", "årsskifte"],
    category: "periodisering & bokslut",
    explanation: "Kontantmetoden (tillåten vid nettoomsättning ≤ 3 mkr) bokför affärshändelser först vid betalning. MEN vid räkenskapsårets slut MÅSTE alla obetalda fakturor bokföras som fordringar/skulder inklusive moms (därav namnet bokslutsmetoden). Momsen hamnar då i årets sista momsperiod.",
    rows: [
      { account: "1510", side: "D", amount: "obetald kundfaktura brutto (vid årsskiftet)" },
      { account: "3001", side: "K", amount: "netto" },
      { account: "2611", side: "K", amount: "moms" }
    ],
    caveats: [
      "Obetald leverantörsfaktura: D kostnad + D 2641 / K 2440",
      "Nästa års betalning bokas mot 1510/2440 — momsen tas INTE igen",
      "Med kontantmetoden skapar fakturaregistrering inget verifikat — verifikatet uppstår först vid betalning",
      "Metodval registreras hos Skatteverket; byte kräver anmälan"
    ],
    sources: ["https://support.fortnox.se/produkthjalp/bokforing/att-valja-bokforingsmetod-faktureringsmetoden-eller-kontantmetoden", "https://www.fortnox.se/fortnox-foretagsguide/driva-foretag/bokforing/kontantmetoden-eller-faktureringsmetoden-vad-ar-skillnaden"]
  },
  {
    id: "forsaljning-inventarie",
    title: "Försäljning av inventarier — vinst/förlust vid avyttring",
    keywords: ["försäljning inventarie", "avyttring", "utrangering", "3973", "7973", "asset disposal", "sälja maskin"],
    category: "periodisering & bokslut",
    explanation: "Vid försäljning bokas anskaffningsvärdet bort (1220 K), ackumulerade avskrivningar återförs (1229 D) och skillnaden mellan pris exkl moms och restvärde blir vinst (3973) eller förlust (7973). Försäljningen är momspliktig.",
    rows: [
      { account: "1930", side: "D", amount: "försäljningspris inkl moms" },
      { account: "2611", side: "K", amount: "utgående moms på priset" },
      { account: "1229", side: "D", amount: "ackumulerade avskrivningar" },
      { account: "1220", side: "K", amount: "anskaffningsvärdet" },
      { account: "3973", side: "K", amount: "vinsten (vid förlust: D 7973)" }
    ],
    caveats: [
      "Bokför årets avskrivningar fram till försäljningsdatum FÖRST",
      "Utrangering utan ersättning: D 1229 + D 7973 (restvärdet) / K 1220",
      "Finansierad maskin där KÖPAREN/säljaren löser krediten direkt hos finansbolaget: ingen bankinsättning — lösenbeloppet bokas D 2350/2390 (extraamortering). Fakturera ändå köparen med moms som vanligt",
      "Medföljande tillbehör som hörde till en ANNAN maskin: delutrangera proportionell del av den maskinens anskaffningsvärde + ack. avskrivningar, annars blir vinsten fel och den kvarvarande maskinen övervärderad",
      "Skatteeffekt: inventarie som köpts OCH sålts samma år utgår helt ur huvudregelns avskrivningsunderlag (30 %-regeln); såld som köpts tidigare år minskar underlaget med försäljningsersättningen",
      "Inkråmsförsäljning av hel verksamhet: ingen moms (undantag i ML)"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/forsaljning-av-inventarier"]
  },
  {
    id: "uttagsbeskattning",
    title: "Eget uttag av varor/tjänster med uttagsmoms",
    keywords: ["uttagsbeskattning", "varuuttag", "privat användning", "self-supply", "3401", "eget bruk"],
    category: "periodisering & bokslut",
    explanation: "Varor/tjänster som tas ut privat utan full betalning intäktsförs med uttagsmoms. Inkomstskattemässigt marknadsvärde; momsmässigt inköpspris/självkostnad (varor). I AB hanteras privat användning i stället som förmån eller försäljning till ägaren.",
    rows: [
      { account: "2013", side: "D", amount: "marknadsvärde + moms (EF; alt 2011)" },
      { account: "3401", side: "K", amount: "momspliktig del (inköpspriset)", description: "Egna uttag momspliktiga" },
      { account: "3404", side: "K", amount: "resterande del till marknadsvärde", description: "Egna uttag momsfria" },
      { account: "2611", side: "K", amount: "moms på inköpspriset" }
    ],
    caveats: [
      "2011/2013 finns bara i EF/HB — i AB: förmån (73xx + AGA) eller fordran på ägaren",
      "Uttag under självkostnad utlöser också uttagsbeskattning"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/uttagsbeskattning.aspx"]
  },

  // ───────────────────────── EGET KAPITAL & ÄGARE ─────────────────────────
  {
    id: "egen-insattning-uttag",
    title: "Egen insättning och eget uttag (enskild firma)",
    keywords: ["egen insättning", "eget uttag", "2018", "2013", "enskild firma", "drawings", "privata pengar"],
    category: "eget kapital & ägare",
    explanation: "Ägare i enskild firma kan inte ta lön — pengar in/ut går via eget kapital. Ingen skatt/AGA vid uttaget; beskattning sker på firmans resultat. Insättning: D 1930 / K 2018. Uttag: D 2013 / K 1930.",
    rows: [
      { account: "2013", side: "D", amount: "uttaget belopp", description: "Egna uttag" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Insättning: D 1930 / K 2018",
      "Privat betald företagskostnad: D kostnad + D 2641 / K 2018",
      "Firmans F-skatt är privat: D 2013 / K 1930 (via skattekonto 2012)",
      "Kontona nollställs mot 2010 vid årsskiftet"
    ],
    sources: ["https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/enskildnaringsverksamhet/lonochegnauttag.4.361dc8c15312eff6fd2b8e0.html"]
  },
  {
    id: "utdelning",
    title: "Utdelning i aktiebolag (3:12)",
    keywords: ["utdelning", "aktieutdelning", "dividend", "2898", "2091", "3:12", "gränsbelopp"],
    category: "eget kapital & ägare",
    explanation: "Utdelning tas av beskattat fritt eget kapital efter stämmobeslut. Inom gränsbeloppet (3:12) beskattas den med 20 % kapitalskatt hos ägaren, ingen AGA. NYA 3:12-REGLER från 1 jan 2026: grundbelopp 4 IBB = 333 600 kr (IBB 2026 = 83 400 kr, fastställt nov 2025) per bolag fördelat på delägarna + lönebaserat utrymme; gamla löneuttagskravet slopat.",
    rows: [
      { account: "2091", side: "D", amount: "beslutad utdelning (vid stämman)" },
      { account: "2898", side: "K", amount: "samma belopp", description: "Outtagen vinstutdelning" }
    ],
    caveats: [
      "Utbetalning: D 2898 / K 1930",
      "Kräver täckning i fritt eget kapital + försiktighetsregeln (ABL 17 kap)",
      "Utdelning över gränsbeloppet beskattas som tjänst (upp till takbelopp)",
      "Max ett grundbelopp per delägare även vid flera bolag (2026)"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/bokfora-utdelning-till-aktieagare", "https://bjornlunden.com/se/bjornkoll/blogg/utdelning-i-famansforetag-nya-reglerna-fran-2026/"]
  },
  {
    id: "aktiekapital",
    title: "Starta AB — aktiekapital och bolagsbildningskostnader",
    keywords: ["aktiekapital", "starta ab", "bolagsbildning", "2081", "share capital", "nybildat", "25000"],
    category: "eget kapital & ägare",
    explanation: "Insättningen av aktiekapitalet (lägst 25 000 kr för privat AB) är första verifikatet. Bolagsbildningskostnader (Bolagsverkets avgift m.m.) är INTE skattemässigt avdragsgilla — bokförs på 6992.",
    rows: [
      { account: "1930", side: "D", amount: "aktiekapitalet (min 25 000 kr privat AB)" },
      { account: "2081", side: "K", amount: "samma belopp", description: "Aktiekapital" }
    ],
    caveats: [
      "Bildningskostnader: D 6992 (ej avdragsgill) / K 1930; återläggs i INK2 4.3",
      "Momsen på bildningskostnader är inte avdragsgill",
      "Apportegendom kräver revisorsintyg, bokas mot tillgångskonto",
      "Bolagsverkets avgift ändras — slå upp aktuellt belopp (bolagsverket.se)"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/aktiekapital", "https://www.bokforingstips.se/artikel/bokforing/bolagsbildningskostnader.aspx"]
  },
  {
    id: "aktieagartillskott",
    title: "Aktieägartillskott — villkorat/ovillkorat och återbetalning",
    keywords: ["aktieägartillskott", "villkorat", "ovillkorat", "2093", "shareholder contribution", "kontrollbalans"],
    category: "eget kapital & ägare",
    explanation: "Tillskott stärker fritt eget kapital och bokförs mot 2093 — kontomässigt lika för villkorat/ovillkorat (skillnaden är avtalsrättslig). Villkorat kan återbetalas ur framtida fritt eget kapital efter stämmobeslut (skattefritt hos mottagaren).",
    rows: [
      { account: "1930", side: "D", amount: "tillskottet" },
      { account: "2093", side: "K", amount: "samma belopp", description: "Erhållna aktieägartillskott" }
    ],
    caveats: [
      "Återbetalning (villkorat, efter stämma): D 2093 / K 2899, sedan D 2899 / K 1930",
      "Får INTE redovisas som skuld — då är det lån (2393)",
      "Återbetalning kräver utdelningsbara medel (ABL:s försiktighetsregel)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/aktieagartillskott.aspx", "https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/villkorat-aktieagartillskott"]
  },

  // ───────────────────────── LÅN & FINANS ─────────────────────────
  {
    id: "banklan",
    title: "Banklån — uppläggning, ränta, amortering, checkkredit",
    keywords: ["banklån", "lån", "amortering", "ränta", "checkkredit", "2350", "8410", "loan", "uppläggningsavgift"],
    category: "lån & finans",
    explanation: "Långfristigt lån bokförs på 2350; uppläggningsavgiften är avdragsgill och momsfri (6570). Ränta = kostnad (8410), amortering = skuldminskning (D 2350) — blanda aldrig ihop dem. Utnyttjad checkräkningskredit visas som kreditsaldo på 2330 (ränta 8420).",
    rows: [
      { account: "2350", side: "D", amount: "amorteringsdelen" },
      { account: "8410", side: "D", amount: "räntedelen" },
      { account: "1930", side: "K", amount: "total månadsbetalning" }
    ],
    caveats: [
      "Utbetalning av lånet: D 1930 (netto) + D 6570 (uppläggningsavgift) / K 2350 (hela lånet)",
      "Läneavier från banken specificerar ränta/amortering — kräv splitten",
      "I bokslut omklassas nästa års amorteringar till kortfristig skuld (2417/2840)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/amortering-och-ranta-lan.aspx"]
  },

  {
    id: "agarlan-in",
    title: "Lån FRÅN aktieägare till bolaget (och förbjudet lån åt andra hållet)",
    keywords: ["aktieägarlån", "lån från ägare", "inlåning", "2393", "shareholder loan", "låna in pengar", "förbjudet lån"],
    category: "lån & finans",
    explanation: "Ägaren får låna UT pengar till sitt AB: bokförs som skuld på 2393 Lån från närstående (kortfristigt: 2893). Marknadsmässig ränta till ägaren är avdragsgill för bolaget (8420) och kapitalinkomst för ägaren (bolaget gör 30 % skatteavdrag och lämnar KU). Åt andra hållet — bolaget lånar ut till ägaren — är FÖRBJUDET LÅN (ABL 21 kap) och beskattas som inkomst av tjänst.",
    rows: [
      { account: "1930", side: "D", amount: "inlånat belopp" },
      { account: "2393", side: "K", amount: "samma belopp", description: "Lån från närstående (långfristigt)" }
    ],
    caveats: [
      "Återbetalning: D 2393 / K 1930 — skattefri för ägaren",
      "Ränta: D 8420 / K 2393 eller 1930; bolaget drar 30 % kapitalskatt på ränteutbetalningen (K 2710-hantering via KU)",
      "Skriv skuldebrev: belopp, ränta, återbetalningsplan",
      "Blanda inte ihop med aktieägartillskott (2093) — tillskott är inte skuld"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/langfristiga-skulder-narstaende.aspx"]
  },

  // ───────────────────────── RÄTTELSER ─────────────────────────
  {
    id: "felrattning",
    title: "Rätta felaktig verifikation (ändringsverifikation)",
    keywords: ["rättelse", "felrättning", "ändringsverifikation", "korrigera", "makulera", "correction", "fel konto", "bokföringslagen"],
    category: "rättelser",
    explanation: "En bokförd verifikation får ALDRIG raderas (5 kap. 5 § BFL). Rättelse sker med en separat ändringsverifikation som korshänvisar till den felaktiga, bokförd i den period felet upptäcks. Enklaste mönstret: backa fel rad, boka rätt rad. Korrigeringsfunktionen (storno) skapar automatiskt en motbokning med referens till originalet.",
    rows: [
      { account: "5010", side: "K", amount: "det felbokade beloppet (backas från fel konto)" },
      { account: "6212", side: "D", amount: "samma belopp (till rätt konto)" }
    ],
    caveats: [
      "Alternativ: full omvändning (spegelvänd kopia) + nytt korrekt verifikat",
      "Ange alltid hänvisning till originalverifikatet i beskrivningen",
      "Om felet påverkar inlämnad momsdeklaration: rätta även deklarationen hos Skatteverket"
    ],
    sources: ["https://www.bfn.se/wp-content/uploads/2020/06/bfnar13-2-kons2.pdf"]
  },
  {
    id: "bokslut-checklista",
    title: "Bokslutet steg för steg — checklista och ordning",
    keywords: ["bokslut", "årsbokslut", "checklista", "year end", "bokslutsarbete", "årsredovisning", "stänga året"],
    category: "periodisering & bokslut",
    explanation: "Bokslutsarbetets ordning spelar roll — skatten kan inte beräknas före dispositionerna, dispositionerna inte före resultatet. Arbetsgång: (1) AVSTÄMNINGAR: bank 1930 mot kontoutdrag, skattekonto 1630 mot Skatteverkets utdrag, kundfordringar/leverantörsskulder mot reskontror, 2710/2731 mot sista AGI, momskonton mot deklarationerna, OBS-kontot till noll. (2) PERIODISERINGAR: obetalda fakturor (kontantmetoden!), förutbetalda kostnader 17xx, upplupna kostnader/intäkter 29xx/17xx, upplupen semesterlöneskuld + sociala avgifter, SLP på pension. (3) LAGER: inventering + lagerförändring 1460/4960. (4) ANLÄGGNINGAR: årets avskrivningar 78xx, utrangeringar/försäljningar. (5) BOKSLUTSDISPOSITIONER: överavskrivningar 8850/2150, periodiseringsfond 8811/21xx, koncernbidrag. (6) SKATT: 8910/2512 på skattemässigt resultat. (7) ÅRETS RESULTAT: 8999/2099 som årets sista verifikat (i en separat bokslutsserie).",
    rows: [],
    caveats: [
      "Kör de automatiska bokslutskontrollerna (year-end readiness) innan du börjar",
      "AB: årsstämma inom 6 månader, årsredovisning till Bolagsverket inom 7 månader från räkenskapsårets slut — förseningsavgift från dag ett",
      "Revisorsplikt AB: två av tre gränser två år i rad — >3 anställda, >1,5 mkr balansomslutning, >3 mkr nettoomsättning",
      "K2 (mindre företag) eller K3 styr periodiserings- och aktiveringsregler; K2 har väsentlighetsregel 5 000 kr",
      "Inga fordringar på ägaren (2893/1680 debet) får finnas på balansdagen — förbjudet lån",
      "Lås perioderna löpande och använd en separat bokslutsserie för bokslutsverifikat"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/driva-foretag/bokforing/bokslut-och-arsredovisning", "https://bolagsverket.se/foretag/aktiebolag/arsredovisningforaktiebolag"]
  },
  {
    id: "kontoavstamning-bokslut",
    title: "Kontoavstämningar inför bokslut",
    keywords: ["avstämning", "kontoavstämning", "stämma av", "reconciliation", "balansavstämning", "bokslutsbilaga"],
    category: "periodisering & bokslut",
    explanation: "Varje balanskonto ska kunna styrkas med underlag (bokslutsbilaga): 1930 mot bankens kontoutdrag, 1630 mot skattekontoutdraget från Skatteverket, 1510 mot kundreskontran och 2440 mot leverantörsreskontran, 2710/2731 mot senaste arbetsgivardeklarationen, momskonton mot inlämnade momsdeklarationer, 1460 mot inventeringslistan, 2890/2893 mot kortfaktura respektive ägaravräkning. Differenser bokförs INNAN bokslut — små oförklarade diffar mot 3740/6991, större måste utredas.",
    rows: [
      { account: "6570", side: "D", amount: "oförklarad bankdiff (småbelopp, t.ex. missad avgift)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Spara varje avstämning som bokslutsbilaga — utdrag + förklaring av differenser",
      "1630-avstämningen fångar obokförd kostnadsränta (8423) och intäktsränta (8314)",
      "Osäkra kundfordringar identifieras här: förfallna >90 dagar → överväg befarad kundförlust (6352/1519)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/avstamningar.aspx"]
  },
  {
    id: "garantiavsattning",
    title: "Garantiavsättning i bokslutet",
    keywords: ["garanti", "garantiavsättning", "avsättning", "warranty provision", "garantiåtagande", "2220"],
    category: "periodisering & bokslut",
    explanation: "Har företaget lämnat garantier på sålda varor/arbeten och förväntade garantikostnader kan uppskattas tillförlitligt (t.ex. utifrån historiskt utfall) görs en avsättning i bokslutet. När garantiarbete sedan utförs tas kostnaden mot avsättningen i stället för resultaträkningen.",
    rows: [
      { account: "6360", side: "D", amount: "förväntade garantikostnader (t.ex. % av garantiförsäljning)", description: "Garantikostnader" },
      { account: "2220", side: "K", amount: "samma belopp", description: "Avsättningar för garantier" }
    ],
    caveats: [
      "Kräver legal/informell förpliktelse + tillförlitlig uppskattning (K3; K2 mer restriktivt)",
      "Utnyttjande: D 2220 / K 24xx-kostnaden eller lageruttaget; omvärdera avsättningen varje bokslut",
      "Skattemässigt avdrag normalt enligt utfallsmetoden eller schablon — dokumentera beräkningen"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/garantikostnader.aspx"]
  },

  // ───────────────────── LAGER 4 (från verkliga bokslutsjobb 2026) ─────────────────────
  {
    id: "overavskrivningar",
    title: "Avskrivning över plan (räkenskapsenlig avskrivning, huvudregeln 30 %)",
    keywords: ["överavskrivning", "avskrivning över plan", "räkenskapsenlig", "huvudregeln", "30-regeln", "8850", "2150", "obeskattad reserv", "kompletteringsregeln", "20-regeln", "excess depreciation"],
    category: "periodisering & bokslut",
    explanation: "Skattemässigt får inventarier skrivas av snabbare än plan: huvudregeln = 30 % av avskrivningsunderlaget (IB skattemässigt värde + årets anskaffningar som finns kvar vid årets slut − ersättning för sålda som köpts tidigare år). Mellanskillnaden mot planavskrivningen bokas som bokslutsdisposition: D 8850 / K 2150 (ackumulerade överavskrivningar, obeskattad reserv). Kräver att bokfört värde = skattemässigt värde (därav bokningen). Gratis skattekredit — ingen schablonränta som periodiseringsfonden, så använd överavskrivningar FÖRE p-fond.",
    rows: [
      { account: "8850", side: "D", amount: "överavskrivning = önskat skattemässigt avdrag − planavskrivning" },
      { account: "2150", side: "K", amount: "samma belopp (ackumuleras som obeskattad reserv)" }
    ],
    caveats: [
      "FÖRLÄNGT/FÖRKORTAT räkenskapsår: procentsatsen JÄMKAS (IL 18:13) — t.ex. 436 dagar → 30 % × 436/365 = 35,8 %. Stor extra avdragsmöjlighet första året",
      "Inventarie köpt OCH såld samma år ingår inte i underlaget alls",
      "Kompletteringsregeln (20 % rakt av anskaffningsvärde per år) får användas i stället — välj per år den som ger störst avdrag",
      "Lägsta-värde-kontroll: bokfört värde (netto efter plan + 2150) får inte understiga underlag × (1 − procentsatsen)",
      "Sätt inte avdraget större än att skattemässigt resultat ≥ 0 om syftet är nollskatt — outnyttjat utrymme sparas automatiskt (lägre framtida avskrivningar = jämnare)",
      "Upplösning senare år: D 2150 / K 8850 (intäktsförs, beskattas då)",
      "Vid KBR-bedömning och kreditanalys: 79,4 % av 2150 räknas som eget kapital"
    ],
    sources: ["https://www4.skatteverket.se/rattsligvagledning/edition/2025.2/331558.html", "https://www.bjornlunden.se/bokf%C3%B6ring/%C3%B6veravskrivningar__205"]
  },
  {
    id: "bankfeed-dubbletter",
    title: "Bankflödesdubbletter — samma pengar bokförda två gånger",
    keywords: ["dubbelbokning", "bankflöde", "bankkoppling", "dubblett", "kundbetalning klump", "1510 kredit", "duplicate", "bankhändelser", "avstämning bank"],
    category: "pragmatisk hantering",
    explanation: "Vanligaste orsaken till en bokföring som inte stämmer mot banken: bankkopplingen har bokfört bankhändelser som REDAN bokförts via fakturamodulen, lönemodulen eller manuellt. Fyra klassiska mönster: (1) kundinsättningar bokade av bankflödet som klump (D 1930 / K 1510) samtidigt som betalningsregistreringen bokat per faktura → 1510 får stort KREDITSALDO; (2) nettolöner bokade av bankflödet mot 2920 fast lönekörningen redan krediterat bank → 2920 får DEBETSALDO; (3) bankgirots leverantörsbetalningsklumpar (LBE) felrubricerade som skatteinbetalningar → 1630 blåses upp; (4) kortköp bokade mot 1930 fast de dras via företagskortet (2890). Facit är alltid bankens kontoutdrag/camt-fil: varje bankrad ska ha EXAKT en bokförd motsvarighet.",
    rows: [],
    caveats: [
      "Diagnos: exportera SIE typ 4, lista alla 1930-transaktioner, matcka rad för rad mot bankens kontoutdrag (belopp + ±3 dagar). Omatchade bokrader = dubbletter eller fel likvidkonto",
      "Klumpbetalningar: EN bankrad kan motsvara FLERA fakturaregistreringar (subset-summa) — bankraden är sanningen",
      "Rätta genom att reversera dubbletten (den som saknar bankunderlag), inte originalet med fakturakopplingen",
      "KORTFÄLLAN: bankavstämning skyddar INTE kortflödet (2890) — kvitton bokade manuellt via Kvitto & Utlägg OCH kortflödets egna verifikat ger dubbletter som bara syns vid jämförelse per leverantör+belopp+datum. Valutaköp kan skilja några kronor (kvittots kurs vs kortets) — matcha på leverantör+dag, inte bara exakt belopp",
      "LEVFAKTURA-FÄLLAN: samma faktura kan registreras två gånger i reskontran (kolla leverantör + FAKTURANUMMER/OCR) och 'betalas' en gång på riktigt + en gång som avprickning mot kort/betaltjänst — kostnaden dubblas osynligt",
      "Kontrollera att varje verifikat har underlag bifogat — kvittokontroll per verifikat är en del av städningen",
      "Symptomkontroller: 1510 ska aldrig ha kreditsaldo, 2920 aldrig debetsaldo, 1630 ska matcha Skatteverkets kontoutdrag, 2890 ska matcha kortfakturan",
      "Slutkontroll: bokfört 1930 = bankens saldo på balansdagen PÅ ÖRET — annars är städningen inte klar"
    ],
    sources: ["https://support.fortnox.se/produkthjalp/bokforing/bankhandelser"]
  },
  {
    id: "forbjudet-lan-rattelse",
    title: "Förbjudet lån upptäckt i bokslutet — rätta som lön i december",
    keywords: ["förbjudet lån", "rättelse", "fordran ägare", "privat uttag", "AGI rättelse", "retroaktiv lön", "2893", "1685", "ABL 21"],
    category: "eget kapital & ägare",
    explanation: "Fordran på ägaren på balansdagen = förbjudet lån (ABL 21:1) som beskattas som lön hos ägaren (IL 11:45) — och HFD 2015:8 visar att återbetalning EFTER årsskiftet normalt inte hjälper. Bästa rättelsen när bokslutet ännu inte är fastställt: boka om beloppet som decemberlön (utan skatteavdrag — regleras via ägarens INK1) + arbetsgivaravgifter, och rätta arbetsgivardeklarationen för december. Då finns ingen fordran på balansdagen → inget förbjudet lån, ingen ÅRL 5:18-not, inget för en framtida revisor att anmärka på.",
    rows: [
      { account: "7220", side: "D", amount: "uttaget belopp (bruttolön, inget skatteavdrag)" },
      { account: "1685", side: "K", amount: "kvittar fordran på ägaren" },
      { account: "7510", side: "D", amount: "AGA 31,42 %" },
      { account: "2731", side: "K", amount: "betalas efter AGI-rättelsen" }
    ],
    caveats: [
      "AGI rättas i e-tjänsten: Inlämnade arbetsgivardeklarationer → december → Rätta uppgifter → +bruttolön på ägaren, 0 kr skatteavdrag. Frivillig rättelse = inget skattetillägg, bara liten kostnadsränta",
      "Ägarens privata INK1 måste också ta upp beloppet (begär omprövning om redan inlämnad)",
      "Alternativet nettolöneavdrag/återbetalning under NÄSTA år tar bort skulden men INTE skatteexponeringen för året lånet fanns på balansdagen",
      "2013 (egna uttag) finns bara i EF — i AB flyttas sådana felbokningar först till 1685, sedan denna rättelse",
      "Affärsmässiga fordringar (utlägg som ska återbetalas, lån till EXTERNA bolag) är inte förbjudna lån — bara ägare/styrelse/närstående träffas"
    ],
    sources: ["https://www4.skatteverket.se/rattsligvagledning/edition/2025.3/338352.html", "https://lagen.nu/dom/hfd/2015:8", "https://www.skatteverket.se/foretag/arbetsgivare/lamnaarbetsgivardeklaration/rattaenarbetsgivardeklaration.4.2cf1b5cd163796a5c8b6698.html"]
  },

  // ───────────────────── LAGER 3 (edge cases, verifierade) ─────────────────────
  {
    id: "sink-lon",
    title: "SINK-lön till utomlands bosatt anställd",
    keywords: ["sink", "utomlands bosatt", "utländsk anställd", "särskild inkomstskatt", "22,5", "foreign employee"],
    category: "lön & personal",
    explanation: "Anställd bosatt utomlands som arbetar tillfälligt i Sverige kan beskattas med SINK i stället för tabellskatt: 22,5 % (2026, sänkt från 25 %; sänks till 20 % 2027) — platt skatt, inga avdrag, ingen deklaration. Kräver BEVILJAT beslut från Skatteverket per anställd innan avdraget görs. Bokförs som vanlig lön; SINK-avdraget går mot 2710. Fulla arbetsgivaravgifter gäller om inte A1-intyg/konvention pekar ut annat land.",
    rows: [
      { account: "7210", side: "D", amount: "bruttolön" },
      { account: "2710", side: "K", amount: "SINK 22,5 % (2026) av bruttolön + förmåner" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "31,42 % × brutto (om svensk socialförsäkring)" },
      { account: "2731", side: "K", amount: "samma AGA-belopp" }
    ],
    caveats: [
      "SINK är frivilligt — den anställde kan välja vanlig beskattning i stället",
      "Utan beviljat SINK-beslut: dra tabellskatt",
      "Skatt och socialförsäkring är SEPARATA frågor — SINK säger inget om AGA (se A1-guiden)"
    ],
    sources: ["https://www.skatteverket.se/privat/internationellt/bosattutomlands/sinksarskildinkomstskattforutomlandsbosatta.4.6fdde64a12cc4eee23080002583.html", "https://support.fortnox.se/produkthjalp/lon/sink-sarskild-inkomstskatt"]
  },
  {
    id: "a1-intyg",
    title: "A1-intyg — anställd socialförsäkrad i annat land (ingen svensk AGA)",
    keywords: ["a1", "a1-intyg", "utsänd", "socialförsäkring", "ingen arbetsgivaravgift", "ruta 131", "posted worker"],
    category: "lön & personal",
    explanation: "Har den anställde giltigt A1-intyg (EU/EES/Schweiz) som visar tillhörighet till annat lands socialförsäkring betalas INGA svenska arbetsgivaravgifter alls — inte reducerade, noll. Lönen redovisas i AGI ruta 131 utan AGA. Skatteavdrag (SINK eller tabell) är en separat fråga och kan fortfarande gälla. Arbetsgivaren kan i stället vara skyldig att betala det andra landets avgifter.",
    rows: [
      { account: "7210", side: "D", amount: "bruttolön" },
      { account: "2710", side: "K", amount: "skatteavdrag om svensk beskattning gäller (SINK/tabell)" },
      { account: "1930", side: "K", amount: "netto" }
    ],
    caveats: [
      "Inga 7510/2731-rader — men spara A1-intyget som underlag",
      "Utan giltigt A1: fulla svenska avgifter gäller (bevisbördan ligger på arbetsgivaren)",
      "Lönemodulen behöver rätt AGI-inställning per anställd"
    ],
    sources: ["https://www.skatteverket.se/foretag/arbetsgivare/internationellanstallning/sandautpersonalforarbeteutomlands/socialavgiftervidutlandsarbete.4.71004e4c133e23bf6db800032777.html"]
  },
  {
    id: "lonevaxling-pension",
    title: "Löneväxling till tjänstepension",
    keywords: ["löneväxling", "lönebyte", "pension växling", "salary exchange", "bruttolöneavdrag pension"],
    category: "lön & personal",
    explanation: "Anställd byter bruttolön mot extra pensionspremie: lönekostnaden minskar och pensionskostnad + SLP (24,26 %) tillkommer. Eftersom AGA (31,42 %) är högre än SLP ger arbetsgivare ofta ett växlingspåslag på ~5,8 % (1,3142/1,2426 − 1). Ska avtalas INNAN lönen tjänas in.",
    rows: [
      { account: "7210", side: "D", amount: "reducerad bruttolön" },
      { account: "7410", side: "D", amount: "växlad premie (+ ev. påslag ~5,8 %)", description: "Pensionsförsäkringspremier" },
      { account: "7533", side: "D", amount: "24,26 % × premien", description: "SLP" },
      { account: "2514", side: "K", amount: "samma SLP-belopp" },
      { account: "2440", side: "K", amount: "premiefaktura (alt 1930)" }
    ],
    caveats: [
      "Växla inte ner lönen under 8,07 IBB = 673 038 kr/år ≈ 56 100 kr/mån (2026, IBB 83 400) — då förloras allmän pensionsavsättning",
      "Påverkar även SGI (sjukpenning/föräldrapenning) och a-kassa",
      "Premien är avdragsgill inom 35 %-regeln (max 10 prisbasbelopp)"
    ],
    sources: ["https://www.svenskforsakring.se/om-forsakring/tjanstepension/lonevaxling/", "https://www.skatteverket.se/privat/skatter/beloppochprocent/2026.4.1522bf3f19aea8075ba21.html"]
  },
  {
    id: "sjukvardsforsakring",
    title: "Privat sjukvårdsförsäkring till anställda",
    keywords: ["sjukvårdsförsäkring", "vårdförsäkring", "hälsoförsäkring", "health insurance", "förmån 60"],
    category: "lön & personal",
    explanation: "Premien är avdragsgill personalkostnad (7621) och momsfri. Den anställde förmånsbeskattas för 60 % av premien (Skatteverkets schablon sedan 2019 — resterande 40 % anses avse skattefri rehab/förebyggande vård). AGA betalas på det skattepliktiga 60 %-värdet via lönekörningen.",
    rows: [
      { account: "7621", side: "D", amount: "hela premien", description: "Sjuk- och hälsovård, avdragsgill" },
      { account: "2440", side: "K", amount: "fakturan (alt 1930)" },
      { account: "7512", side: "D", amount: "31,42 % × (60 % av premien)", description: "AGA på förmånsvärdet" },
      { account: "2731", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Förmånen hanteras netto-noll i lönen (7388/7399-teknik) och AGI-rapporteras per anställd",
      "Om försäkringsbolaget specificerar rehab-/förebyggande-del separat kan fördelningen avvika från schablonen",
      "Ingen moms på försäkringspremier — ingen 2641-rad"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/sjukvardsforsakring.aspx", "https://www.svenskforsakring.se/aktuellt/nyheter/2019/formansvardet-for-sjukvardsforsakring-60-procent/"]
  },
  {
    id: "fora-faktura",
    title: "Fora-faktura — Avtalspension SAF-LO och försäkringar (arbetare)",
    keywords: ["fora", "avtalspension", "saf-lo", "afa", "tgl", "tfa", "ags", "kollektivavtal försäkring"],
    category: "lön & personal",
    explanation: "Fora-fakturan blandar komponenter med olika behandling: Avtalspension SAF-LO (premie + premiebefrielse), deltidspension och livsarbetstidspension är PENSION och utlöser SLP 24,26 %; riskförsäkringarna AGS, AGB, TGL, TFA och omställningsförsäkring gör det INTE. Dela fakturan efter Foras specifikation i stället för att boka allt som en klumpkostnad.",
    rows: [
      { account: "7571", side: "D", amount: "hela Fora-fakturan (alt dela: pensionsdel separat)", description: "Arbetsmarknadsförsäkringar" },
      { account: "2440", side: "K", amount: "fakturabeloppet" },
      { account: "7533", side: "D", amount: "24,26 % × pensionsdelen", description: "SLP endast på pensionskomponenterna" },
      { account: "2514", side: "K", amount: "samma SLP-belopp" }
    ],
    caveats: [
      "Foras fakturaspecifikation visar vilka delar som är SLP-grundande — Fora anger även SLP-underlaget",
      "Tjänstemän: motsvarande via Collectum/ITP i stället",
      "Momsfritt — inga 2641-rader"
    ],
    sources: ["https://www.fora.se/foretag/kostnad-och-faktura/sarskild-loneskatt-pa-pensionskostnader/", "https://bjornlunden.com/se/bjornkoll/blogg/bokfora-fora-praktiska-konteringsexempel/"]
  },
  {
    id: "foraldralon",
    title: "Föräldralön (kollektivavtalad föräldraersättning)",
    keywords: ["föräldralön", "föräldraledighet", "vab", "föräldrapenningtillägg", "parental pay", "7283"],
    category: "lön & personal",
    explanation: "Föräldralön enligt kollektivavtal (utfyllnad ovanpå Försäkringskassans föräldrapenning) bokförs på 7083 (kollektivanställda) / 7283 (tjänstemän) och behandlas som vanlig bruttolön: skatteavdrag + full AGA. VAB och föräldraledighet i sig är löneAVDRAG — ingen företagskostnad utöver ev. avtalad utfyllnad.",
    rows: [
      { account: "7283", side: "D", amount: "föräldralön (tjänstemän; 7083 arbetare)" },
      { account: "2710", side: "K", amount: "preliminärskatt" },
      { account: "1930", side: "K", amount: "netto" },
      { account: "7510", side: "D", amount: "31,42 % × föräldralönen" },
      { account: "2731", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Föräldrapenningen betalas av Försäkringskassan direkt till den anställde — passerar aldrig bolaget",
      "Frånvaroavdraget hanteras i lönemodulen (reducerad 7210)"
    ],
    sources: ["https://www.faronline.se/dokument/rattserien/ratt-lon/f/rl_foraldralon/"]
  },
  {
    id: "personaloptioner",
    title: "Personaloptioner — kvalificerade (KPO) vs vanliga",
    keywords: ["personaloptioner", "kpo", "optioner", "incitamentsprogram", "teckningsoptioner", "stock options"],
    category: "eget kapital & ägare",
    explanation: "Kvalificerade personaloptioner (villkor 2026: bolaget <150 anställda, nettoomsättning ELLER balansomslutning ≤280 mkr, <10 år gammalt, optionsvärde max 3 mkr/anställd och 75 mkr totalt, intjänande ≥3 år): INGEN förmånsbeskattning och INGEN AGA vid utnyttjandet — beskattning först som kapital när aktierna säljs. Icke-kvalificerade personaloptioner: skattepliktig förmån + AGA vid utnyttjandet. Teckningsoptioner köpta till marknadsvärde (Black & Scholes) är värdepapper — ingen förmån alls.",
    rows: [],
    caveats: [
      "Kvalificering är villkorskänslig (bransch, ägande, arbetstid ≥75 %) — juridisk granskning innan programmet sjösätts",
      "Icke-kvalificerad option vid utnyttjande: förmån = marknadsvärde − lösenpris → förmånsteknik + 7512/2731",
      "Emission vid utnyttjande bokförs mot 2081/2097 (aktiekapital/överkursfond)"
    ],
    sources: ["https://www.faronline.se/dokument/rattserien/ratt-skatt/k/rs_kvalificeradepersonaloptioner/"]
  },
  {
    id: "sponsring",
    title: "Sponsring — reklam eller gåva?",
    keywords: ["sponsring", "sponsra", "sponsor", "idrottsförening", "fotboll", "förening", "reklam", "5980", "sponsorship"],
    category: "inköp & kostnader",
    explanation: "Sponsring är avdragsgill ENDAST till den del det finns motprestation till marknadsvärde (loggexponering, annonser, biljetter, lokalhyra) — kräver avtal som specificerar motprestationerna. Överskjutande del är gåva och ej avdragsgill. Moms får lyftas på reklamdelen.",
    rows: [
      { account: "5980", side: "D", amount: "motprestationens marknadsvärde", description: "PR, institutionell reklam och sponsring" },
      { account: "2641", side: "D", amount: "moms på reklamdelen" },
      { account: "6992", side: "D", amount: "överskjutande gåvodel (ej avdragsgill, inkl dess moms)" },
      { account: "1930", side: "K", amount: "brutto (alt 2440)" }
    ],
    caveats: [
      "Utan avtal/motprestation: hela beloppet 6992 — praxis: utan motprestation inget avdrag",
      "Biljetter/evenemang som ingår kan träffas av representationsreglerna i stället",
      "Dokumentera värderingen av motprestationerna"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/sponsring", "https://www.ey.com/sv_se/insights/private-business/sponsring-utan-motprestation-inget-avdrag"]
  },
  {
    id: "bidrag-stod",
    title: "Statliga bidrag och stöd (näringsbidrag, lönebidrag)",
    keywords: ["bidrag", "stöd", "näringsbidrag", "lönebidrag", "3985", "3988", "grant", "subsidy"],
    category: "periodisering & bokslut",
    explanation: "Erhållna offentliga stöd är momsfria (ingen motprestation = ingen omsättning) och intäktsförs: statliga bidrag/stöd 3985, personalrelaterade bidrag (lönebidrag, korttidsstöd) 3988, övriga/EU-bidrag 3989. Bidrag som avser FRAMTIDA kostnader skuldförs som förutbetald intäkt och intäktsförs i takt med kostnaderna (matchning).",
    rows: [
      { account: "1930", side: "D", amount: "mottaget bidrag" },
      { account: "3988", side: "K", amount: "samma belopp", description: "Personalbidrag (statligt stöd: 3985, EU/övrigt: 3989)" }
    ],
    caveats: [
      "Bidrag knutet direkt till ett inköp kan alternativt minska kostnaden/anskaffningsvärdet",
      "Återbetalningsskyldighet (villkorat stöd) → skuldför i stället",
      "Periodisering: skuldför mot 2990-gruppen, intäktsför i takt med kostnaderna"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/lonebidrag.aspx", "https://www.bokio.se/hjalp/bokforing/bokforingshjalp/bokfora-statliga-bidrag/"]
  },
  {
    id: "skattekonto-ranta",
    title: "Ränta på skattekontot (intäkts- och kostnadsränta)",
    keywords: ["skattekonto ränta", "intäktsränta", "kostnadsränta", "8314", "8423", "tax account interest"],
    category: "lån & finans",
    explanation: "Intäktsränta på skattekontot är SKATTEFRI (D 1630 / K 8314); kostnadsränta är EJ AVDRAGSGILL (D 8423 / K 1630). Båda justeras skattemässigt i deklarationen. Syns på skattekontoutdraget och missas ofta i avstämningen.",
    rows: [
      { account: "8423", side: "D", amount: "kostnadsränta (ej avdragsgill)", description: "Kostnadsränta skattekonto" },
      { account: "1630", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Intäktsränta: D 1630 / K 8314 (skattefri — justeras i INK2)",
      "Undvik kostnadsräntan genom att betala in i tid — den är hög sedan räntelagsändringarna"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/skattekonto.aspx"]
  },
  {
    id: "trangselskatt",
    title: "Trängselskatt och infrastrukturavgift — företagsbil",
    keywords: ["trängselskatt", "infrastrukturavgift", "broavgift", "5616", "congestion tax"],
    category: "fordon",
    explanation: "Trängselskatt för TJÄNSTERESOR är avdragsgill (5616, momsfri — det är en skatt). Sedan 2018 ingår trängselskatt INTE i bilförmånsschablonen: privata passager med förmånsbil är en SEPARAT skattepliktig förmån (kräver körjournal, proportionering per dag tillåten, AGI ruta 012).",
    rows: [
      { account: "5616", side: "D", amount: "trängselskatt tjänsteresor", description: "Trängselskatt, avdragsgill" },
      { account: "1930", side: "K", amount: "samma belopp (alt 2890 företagskort)" }
    ],
    caveats: [
      "Privat del med förmånsbil förmånsbeskattas separat — skattepliktig andra månaden efter passagen",
      "Ingen moms på trängselskatt/infrastrukturavgift",
      "Färje-/broavgifter från privata operatörer med moms: vanlig resekostnad 58xx med 2641"
    ],
    sources: ["https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/bilforman/trangselskattvidprivatkorningmedformansbil.4.3016b5d91791bf546791a4a.html"]
  },
  {
    id: "terminalglasogon",
    title: "Terminalglasögon (arbetsredskap, skattefritt)",
    keywords: ["terminalglasögon", "glasögon", "synundersökning", "arbetsredskap", "screen glasses"],
    category: "lön & personal",
    explanation: "Terminalglasögon för bildskärmsarbete är skattefritt arbetsredskap: full avdragsrätt, fullt momsavdrag, ingen förmån. Bokförs på 7690 (övriga personalkostnader) eller 5480. Synundersökningen är momsfri sjukvård (7621).",
    rows: [
      { account: "7690", side: "D", amount: "glasögon netto (alt 5480)" },
      { account: "2641", side: "D", amount: "moms" },
      { account: "1930", side: "K", amount: "brutto" }
    ],
    caveats: [
      "Kräver koppling till bildskärmsarbete + synundersökning — spara underlaget",
      "Vanliga privatglasögon bekostade av bolaget = skattepliktig förmån"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/terminalglasogon"]
  },
  {
    id: "personalbil-nettoloneavdrag",
    title: "Nettolöneavdrag på bilförmån (personalbil)",
    keywords: ["nettolöneavdrag", "personalbil", "bilförmån avdrag", "7388", "net salary deduction"],
    category: "lön & personal",
    explanation: "Betalar den anställde för bilförmånen via NETTOlöneavdrag reduceras förmånsvärdet krona för krona (fullt avdrag → förmån 0 i AGI) — sänker både skatt och AGA-underlag. Avdraget krediteras 7388. Bruttolöneavdrag reducerar däremot INTE förmånsvärdet, bara lönen.",
    rows: [
      { account: "7210", side: "D", amount: "bruttolön (oförändrad)" },
      { account: "2710", side: "K", amount: "preliminärskatt" },
      { account: "7388", side: "K", amount: "nettolöneavdraget", description: "Anställdas ersättningar för erhållna förmåner" },
      { account: "1930", side: "K", amount: "netto minus avdraget" }
    ],
    caveats: [
      "Kvarvarande förmånsvärde i AGI ruta 012, avdraget i ruta 013",
      "Nettolöneavdrag påverkar inte SGI/PGI — bruttolönen är oförändrad"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/nettoloneavdrag.aspx"]
  },

  {
    id: "egenutvecklad-programvara",
    title: "Egenutvecklad programvara/webbplats — aktivering (K3)",
    keywords: ["egenutvecklad", "programvara", "utvecklingsutgifter", "aktivera utveckling", "1012", "2089", "capitalized development", "saas utveckling"],
    category: "periodisering & bokslut",
    explanation: "Under K3 kan utvecklingsutgifter (efter forskningsfasen) aktiveras som immateriell tillgång: 1010 Utvecklingsutgifter / 1012 Balanserade utgifter för programvaror. Motposten är Aktiverat arbete för egen räkning i kontogrupp 38 — VÄLJ RÄTT UNDERKONTO: 3870 för personalkostnader (det vanliga för mjukvara), 3840 material, 3850 omkostnader. AB MÅSTE samtidigt binda motsvarande belopp i Fond för utvecklingsutgifter (2089), som upplöses i takt med avskrivningarna. K2: aktivering av egenupparbetade immateriella tillgångar är FÖRBJUDEN — allt kostnadsförs direkt.",
    rows: [
      { account: "1012", side: "D", amount: "aktiverade utvecklingsutgifter (nedlagda kostnader)", description: "Balanserade utgifter för programvaror" },
      { account: "3870", side: "K", amount: "personaldelen", description: "Aktiverat arbete, personal (material: 3840)" },
      { account: "2098", side: "D", amount: "samma totalbelopp", description: "Fritt eget kapital binds" },
      { account: "2089", side: "K", amount: "samma belopp", description: "Fond för utvecklingsutgifter (krav för AB i K3)" }
    ],
    caveats: [
      "Avskrivning: D 7811 / K 1019; max 5 år om nyttjandeperioden inte kan fastställas tillförlitligt (ÅRL)",
      "Fonden 2089 minskas i takt med avskrivningar/nedskrivningar (omvänd bokning mot 2091/2098)",
      "Forskningsfasen kostnadsförs alltid; endast utvecklingsfasen med påvisbar teknisk/ekonomisk genomförbarhet aktiveras",
      "K2-företag: allt kostnadsförs — byt till K3 om aktivering behövs"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/aktiverat-arbete-for-egen-rakning.aspx", "https://blogg.pwc.se/foretagarbloggen/bokfora-fond-utvecklingsutgifter-aktivering-it-investeringar"]
  },
  {
    id: "immateriella-rattigheter",
    title: "Förvärvade immateriella rättigheter (patent, varumärke, goodwill)",
    keywords: ["patent", "varumärke", "goodwill", "licens", "immateriell tillgång", "1030", "1050", "1070", "intangible"],
    category: "periodisering & bokslut",
    explanation: "FÖRVÄRVADE immateriella rättigheter aktiveras och skrivs av. BAS-karta: 1020 koncessioner, 1030 patent, 1040 licenser, 1050 varumärken, 1060 hyresrätter/tomträtter, 1070 goodwill (endast förvärvad, t.ex. vid inkråmsköp). Avskrivningar: 7813 patent, 7814 licenser, 7815 varumärken, 7816 hyresrätter, 7817 goodwill.",
    rows: [
      { account: "1030", side: "D", amount: "köpeskilling för rättigheten (patent; varumärke 1050, goodwill 1070)" },
      { account: "2641", side: "D", amount: "moms där tillämpligt" },
      { account: "1930", side: "K", amount: "brutto (alt 2440)" }
    ],
    caveats: [
      "Egenupparbetade varumärken/goodwill får ALDRIG aktiveras",
      "Domännamn: registreringsavgift = kostnad (6230); FÖRVÄRVAD värdefull domän kan aktiveras som liknande rättighet",
      "Avskrivningstid: nyttjandeperiod, presumtion max 5 år om osäker (ÅRL); goodwill K2 max 5 år, K3 max 10 år"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/immateriella-anlaggningstillgangar.aspx"]
  },
  {
    id: "kop-fastighet",
    title: "Köp av fastighet — byggnad, mark, lagfart, pantbrev",
    keywords: ["fastighet", "fastighetsköp", "lagfart", "pantbrev", "stämpelskatt", "1110", "1130", "property purchase"],
    category: "periodisering & bokslut",
    explanation: "Köpeskillingen delas mellan byggnad (1110, skrivs av) och mark (1130, skrivs ALDRIG av) — fördela efter taxeringsvärdenas proportioner. Stämpelskatt för lagfart (4,25 % för juridisk person, 1,5 % fysisk, 2026) + expeditionsavgift ingår i anskaffningsvärdet och fördelas på samma sätt. Fastighetsköp är momsfritt.",
    rows: [
      { account: "1110", side: "D", amount: "byggnadens andel (inkl dess andel av stämpelskatten)" },
      { account: "1130", side: "D", amount: "markens andel (inkl dess andel av stämpelskatten)" },
      { account: "1930", side: "K", amount: "kontantdel" },
      { account: "2350", side: "K", amount: "fastighetslån" }
    ],
    caveats: [
      "Pantbrev (2 % stämpelskatt): hör till belåningen, inte förvärvet — vanligast är att kostnadsföra direkt (6570-området); aktivering förekommer men är minoritetspraxis",
      "Avskrivning byggnad: D 7821 / K 1119 efter byggnadstyp/nyttjandeperiod; K3 kan kräva komponentavskrivning",
      "Fastighetsskatt/avgift: D 5191 / K 2513 (bokförs normalt i bokslutet)",
      "Momsavdrag på driftskostnader styrs av användningen (frivillig hyresmoms, blandad verksamhet)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/utgifter-lagfart.aspx", "https://www.lantmateriet.se/sv/fastighet-och-mark/kopa-aga-salja-eller-ge-bort/Stampelskatt-och-avgifter/"]
  },
  {
    id: "finansiell-leasing",
    title: "Finansiell leasing (K3) — tillgång och skuld i balansen",
    keywords: ["finansiell leasing", "finance lease", "leasingskuld", "k3 leasing", "maskinleasing"],
    category: "lån & finans",
    explanation: "Under K3 redovisas finansiell leasing (leasing som i praktiken är ett avbetalningsköp — äganderisken hos leasetagaren) som tillgång + skuld: aktivera nuvärdet, dela betalningarna i ränta och amortering, skriv av tillgången. K2 tillåter INTE detta — där kostnadsförs all leasing operationellt (som billeasing-guiden).",
    rows: [
      { account: "1220", side: "D", amount: "nuvärdet av leasingbetalningarna (alt 1240 fordon)" },
      { account: "2390", side: "K", amount: "leasingskuld" }
    ],
    caveats: [
      "Löpande betalning: D 8410 (räntedel) + D 2390 (amortering) / K 1930",
      "Avskrivning: D 7832/7834 / K 1229/1249 över nyttjandeperiod eller leasingperiod",
      "K2: alltid operationell redovisning — enklare men ger missvisande soliditet vid stora leasingåtaganden",
      "Personbilsleasing: momsreglerna (halva momsen) gäller oavsett redovisningsmetod"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/finansiell-leasing.aspx"]
  },
  {
    id: "hyra-maskin",
    title: "Hyra av maskiner och utrustning (korttidshyra)",
    keywords: ["maskinhyra", "hyra utrustning", "hyra verktyg", "5220", "equipment rental", "liftuthyrning"],
    category: "inköp & kostnader",
    explanation: "Korttidshyra av maskiner/utrustning (bygglift, minigrävare, ställning) är en vanlig driftskostnad: 5210 hyra av maskiner/andra tekniska anläggningar eller 5220 hyra av inventarier/verktyg, fullt momsavdrag.",
    rows: [
      { account: "5220", side: "D", amount: "hyra netto (maskiner: 5210)" },
      { account: "2641", side: "D", amount: "moms" },
      { account: "2440", side: "K", amount: "brutto (alt 1930)" }
    ],
    caveats: [
      "Försäkring/skadeavgifter på hyresfakturan: momsfria rader bokas separat (6310/5220 utan moms)",
      "Uthyrning MED förare inom bygg → omvänd byggmoms kan gälla",
      "Långtidsleasing: se leasingguiderna i stället"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/hyra-maskiner.aspx"]
  },
  {
    id: "uthyrning-maskin",
    title: "Uthyrning av maskiner/utrustning (intäktssidan)",
    keywords: ["uthyrning", "hyra ut maskin", "hyresintäkt maskin", "3911", "rental income"],
    category: "försäljning & betalväxlar",
    explanation: "Uthyrning av maskiner/utrustning är momspliktig tjänst (25 %): intäkt på 3911 Hyresintäkter (alt eget 30xx-konto). Deposition från hyrestagaren är en SKULD, inte intäkt, tills den återbetalas eller tas i anspråk.",
    rows: [
      { account: "1510", side: "D", amount: "brutto" },
      { account: "3911", side: "K", amount: "hyra netto", description: "Hyresintäkter" },
      { account: "2611", side: "K", amount: "utgående moms 25 %" }
    ],
    caveats: [
      "Deposition: D 1930 / K 2499 (övriga kortfristiga skulder) — omklassas till intäkt endast vid skada/förverkande",
      "Skadeersättning från hyrestagare: normalt momsfri skadeståndskaraktär — bedöm per fall",
      "Uthyrning med förare inom bygg: omvänd byggmoms kan gälla (fakturera utan moms)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/hyresintakter.aspx"]
  },
  {
    id: "presentkort",
    title: "Presentkort — enfunktions- vs flerfunktionsvoucher",
    keywords: ["presentkort", "voucher", "gift card", "2421", "enfunktionsvoucher", "flerfunktionsvoucher"],
    category: "moms",
    explanation: "EU:s voucherregler: ENFUNKTIONSVOUCHER (SPV — momssats och land kända vid utfärdandet) beskattas när kortet SÄLJS; FLERFUNKTIONSVOUCHER (MPV — kan lösas in mot olika momssatser) beskattas först vid INLÖSEN. Sälj MPV: hela beloppet som skuld utan moms. Lös in: skulden mot försäljning + moms.",
    rows: [
      { account: "1930", side: "D", amount: "sålt presentkort (MPV)" },
      { account: "2421", side: "K", amount: "hela beloppet — ingen moms ännu", description: "Presentkortsskuld" }
    ],
    caveats: [
      "Inlösen MPV: D 2421 / K 30xx + K 2611 (varans momssats)",
      "SPV: momsen redan vid försäljningen — D 1930 / K 2421 netto + K 2611",
      "Förfallna okörda presentkort: D 2421 / K 3690 (övriga sidointäkter) — MPV utan moms (skattskyldigheten inträdde aldrig); SPV-momsen justeras INTE tillbaka",
      "Kundförskott utan voucher: 2420-mönstret i stället"
    ],
    sources: ["https://www.bjornlunden.se/bokf%C3%B6ring/bokf%C3%B6ra-presentkort__338", "https://blogg.pwc.se/foretagarbloggen/presentkort-moms"]
  },
  {
    id: "marketplace-payout",
    title: "Marketplace/PSP-avräkning — Stripe, PayPal, Amazon (payout, avgift, reserv)",
    keywords: ["stripe", "paypal", "amazon", "marketplace", "payout", "rolling reserve", "avräkning", "e-handel"],
    category: "försäljning & betalväxlar",
    explanation: "Bokför BRUTTOförsäljningen mot fordran på leverantören (1580) på försäljningsdagen; vid payout bokas nettot till bank, avgiften som kostnad (6570, oftast momsfri finansiell tjänst) och kvarhållen rolling reserve som SEPARAT fordran — reserven är en tillgång, inte en avgift. Stäm av mot leverantörens avräkningsrapport, inte bara bankinsättningen.",
    rows: [
      { account: "1930", side: "D", amount: "utbetalt netto" },
      { account: "6570", side: "D", amount: "avgift (oftast momsfri)" },
      { account: "1680", side: "D", amount: "kvarhållen reserv", description: "Fordran: rolling reserve" },
      { account: "1580", side: "K", amount: "brutto avräknat" }
    ],
    caveats: [
      "Försäljningen bokas separat: D 1580 / K 3001 + K 2611 (per betalväxel-guiden)",
      "Marketplace kan vara 'deemed supplier' momsmässigt (plattformen säljer åt dig) — kontrollera per plattform och kundland",
      "Amazon FBA i andra EU-länder kan skapa utländska momsregistreringskrav (lagerflytt = unionsintern överföring)",
      "Reserven löses upp: D 1930 / K 1680 vid senare utbetalning"
    ],
    sources: ["https://www.bokio.se/hjalp/bokforing/bokforingshjalp/hur-bokfors-paypal-zettle-och-liknande/"]
  },
  {
    id: "chargeback",
    title: "Chargeback/korttvist från betalväxel",
    keywords: ["chargeback", "korttvist", "återkrav", "dispute", "kortbedrägeri"],
    category: "försäljning & betalväxlar",
    explanation: "Vid chargeback drar betalväxeln tillbaka beloppet + tvistavgift. Separera tre delar: den förlorade försäljningen (backa intäkt + moms via kreditering, eller kundförlust om varan är borta), tvistavgiften (6570, momsfri) och avräkningen mot 1580.",
    rows: [
      { account: "3001", side: "D", amount: "backad försäljning netto (alt 6351/6352 kundförlust om varan ej returnerats)" },
      { account: "2611", side: "D", amount: "backad utgående moms" },
      { account: "6570", side: "D", amount: "tvistavgift" },
      { account: "1580", side: "K", amount: "totalt draget belopp" }
    ],
    caveats: [
      "Vinner du tvisten: spegelvänd återbokningen när beloppet återförs",
      "Om varan INTE returnerats: överväg konstaterad kundförlust-mönstret (momsen får återtas först vid konstaterad förlust)",
      "Stäm av mot växelns dispute-rapport"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/kundforluster.aspx"]
  },
  {
    id: "aktier-vardepapper",
    title: "Aktier och fonder i AB — placeringar och näringsbetingade andelar",
    keywords: ["aktier", "fonder", "värdepapper", "placering", "1810", "8350", "näringsbetingade andelar", "utdelning aktier"],
    category: "lån & finans",
    explanation: "KORTFRISTIGA placeringar (noterade aktier/fonder): köp D 1810 / K 1930; försäljningsresultat på 8350 (K vinst / D förlust — samma konto). NÄRINGSBETINGADE andelar (onoterade, eller ≥10 % röster): dotterbolag 1310, andra företag 1350-gruppen — utdelning (8010 koncern / 8210 övriga) och kapitalvinst (8020/8220) är SKATTEFRIA för näringsbetingade; justeras i deklarationen, inte i bokföringen.",
    rows: [
      { account: "1810", side: "D", amount: "köpeskilling inkl courtage (noterade, kortfristigt)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Försäljning: D 1930 (likvid) / K 1810 (anskaffningsvärde) / K 8350 vinst (eller D 8350 förlust)",
      "Utdelning på placeringar: D 1930 / K 8210; utländsk källskatt: D 1683-fordran om avräkningsbar",
      "Kapitalförlust på noterade placeringar hamnar i aktiefållan skattemässigt (kvittas endast mot aktievinster)",
      "Värdering i bokslut: LVP för omsättningstillgångar (nedskrivning D 8370)"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/aktier-placeringar.aspx", "https://www.bokforingstips.se/artikel/bokforing/naringsbetingade-andelar.aspx"]
  },
  {
    id: "krypto",
    title: "Kryptovaluta i aktiebolag",
    keywords: ["krypto", "bitcoin", "kryptovaluta", "crypto", "1880", "digital tillgång"],
    category: "lån & finans",
    explanation: "Klassificering efter syfte: handel/trading = lagertillgång (14xx), annars kortfristig placering 1880 Andra kortfristiga placeringar (långsiktigt: 1350-gruppen). Växling krypto↔fiat är momsfri (EU-domen Hedqvist). Realiserade vinster/förluster beskattas som näringsverksamhet och bokförs vanligen mot 8350.",
    rows: [
      { account: "1880", side: "D", amount: "anskaffningsvärde vid köp", description: "Andra kortfristiga placeringar" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Försäljning: D 1930 / K 1880 (bokfört värde) / K 8350 vinst (D förlust)",
      "Mining/staking/betalningar i krypto har EGNA moms- och intäktsregler — bedöm separat",
      "Krav på spårbar värdering per transaktion (växlingskurs + tidpunkt) — spara exchange-historik",
      "Ingen särskild BFN-standard finns — dokumentera valda principer"
    ],
    sources: ["https://www.skatteverket.se/privat/skatter/vardepapper/andratillgangar/kryptovalutor.4.15532c7b1442f256bae11b60.html"]
  },
  {
    id: "koncernbidrag",
    title: "Koncernbidrag — lämnat och mottaget",
    keywords: ["koncernbidrag", "group contribution", "8820", "8830", "dotterbolag", "moderbolag"],
    category: "eget kapital & ägare",
    explanation: "Koncernbidrag flyttar skattemässigt resultat mellan svenska koncernbolag (helägt = >90 % av andelarna, ägt hela året, båda skattskyldiga i Sverige, ÖPPET redovisat i bådas deklarationer samma år). Bokförs som bokslutsdisposition över resultaträkningen i både K2 och K3.",
    rows: [
      { account: "8830", side: "D", amount: "lämnat koncernbidrag", description: "Lämnade koncernbidrag" },
      { account: "2860", side: "K", amount: "samma belopp", description: "Skuld till koncernföretag (alt 1930 direkt)" }
    ],
    caveats: [
      "Mottagande bolag: D 1660/1930 / K 8820 Erhållna koncernbidrag",
      "Värdeöverföring måste faktiskt ske (senast vid deklarationstidpunkten)",
      "Påverkar skatten, aldrig momsen",
      "Bidrag nedåt/uppåt/sidledes har olika villkor — IL 35 kap"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/koncernbidrag.aspx", "https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/aktiebolag/koncernbidrag.4.109dcbe71721adafd257604.html"]
  },
  {
    id: "koncern-mellanhavanden",
    title: "Mellanhavanden mellan koncernbolag (lån, avräkning, ränta)",
    keywords: ["koncernlån", "mellanhavande", "1660", "2860", "intercompany", "koncernkonto"],
    category: "lån & finans",
    explanation: "Fordringar/skulder mellan koncernbolag hålls på egna konton: 1660 Kortfristiga fordringar hos koncernföretag / 2860 Kortfristiga skulder till koncernföretag (långfristiga: 1320/2360). Ränta: 8360 Ränteintäkter från koncernföretag / 8460 Räntekostnader till koncernföretag — INTE 8310/8410.",
    rows: [
      { account: "1660", side: "D", amount: "utlånat/avräknat belopp till koncernbolag" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Marknadsmässig ränta krävs (internprissättning); dokumentera med låneavtal",
      "Blanda inte ihop med kundfordringar på koncernbolag från varuförsäljning (1560/2460)",
      "Lån till FYSISK person som är ägare är förbjudet lån — koncernundantag gäller bara bolag",
      "Stäm av 1660/2860 mot motpartens spegelkonton varje bokslut"
    ],
    sources: ["https://www.bas.se/kontoplaner/"]
  },
  {
    id: "ata-retention",
    title: "ÄTA-arbeten och innehållen betalning (retention) i entreprenad",
    keywords: ["äta", "ändringsarbete", "innehållen betalning", "retention", "entreprenad", "slutbesiktning"],
    category: "försäljning & betalväxlar",
    explanation: "ÄTA-arbeten (ändrings-/tilläggsarbeten) faktureras som vanlig entreprenadförsäljning — kräver beställarens godkännande och dokumentation; omvänd byggmoms om kunden är byggföretag. INNEHÅLLEN BETALNING (vanligen 5-10 % till godkänd slutbesiktning) är fortfarande en kundfordran — inte rabatt, inte förlust — och momsen redovisas på HELA fakturan direkt.",
    rows: [
      { account: "1510", side: "D", amount: "hela fakturan inkl innehållen del" },
      { account: "3041", side: "K", amount: "netto (alt 3231 vid omvänd byggmoms)" },
      { account: "2611", side: "K", amount: "moms på hela beloppet (utgår vid omvänd byggmoms)" }
    ],
    caveats: [
      "Delbetalning: D 1930 (utbetald del) / K 1510; resterande ligger kvar på 1510 (gärna underkonto för innehållna medel)",
      "Momsen förfaller på fakturans hela belopp trots att betalning hålls inne",
      "Odokumenterade ÄTA är den klassiska tvistekällan — skriftligt godkännande före utförande",
      "Vid bokslut: bedöm innehållna fordringar för nedskrivningsbehov"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/pagaende-arbeten.aspx"]
  },
  {
    id: "ingangsbalanser",
    title: "Ingångsbalanser vid byte av bokföringssystem",
    keywords: ["ingångsbalans", "ingående balans", "byte system", "migrering", "opening balance", "ny bokföring"],
    category: "pragmatisk hantering",
    explanation: "Vid systembyte läggs ingående balanser för ALLA balanskonton in per bytesdatumet — de måste exakt matcha föregående systems utgående balanser (stäm mot senaste bokslut/SIE). Kund- och leverantörsreskontror läses in PER FAKTURA (inte bara 1510/2440-klumpsummor) så att betalningsmatchningen fungerar.",
    rows: [],
    caveats: [
      "Reskontrorna importeras separat (kund-/leverantörsfakturaimport eller SIE) — ingående balanser räcker inte",
      "Differens mot gamla systemet får ALDRIG slätas ut mot resultatkonto — hitta felet",
      "Byt helst vid räkenskapsårsskifte; mitt-i-året-byte kräver även periodens huvudbok",
      "Spara gamla systemets SIE-filer som arkiv (7 års arkiveringsplikt)"
    ],
    sources: ["https://support.fortnox.se/produkthjalp/bokforing/ingaende-balanser"]
  },
  {
    id: "byte-bokforingsmetod",
    title: "Byte mellan kontantmetoden och faktureringsmetoden",
    keywords: ["byta metod", "kontantmetod byte", "faktureringsmetod byte", "bokföringsmetod", "method change"],
    category: "pragmatisk hantering",
    explanation: "Byte görs vid räkenskapsårsskifte. Kontant→fakturering: öppna obetalda fakturor bokfördes redan i årsskiftesbokningen (bokslutsmetoden) — se till att de inte dubbelbokas när de betalas i nya året. Fakturering→kontant kräver anmälan till Skatteverket (momsredovisningstidpunkten ändras) och omsättning ≤3 mkr.",
    rows: [],
    caveats: [
      "Metoden sätts per räkenskapsår — den kan inte ändras mitt i året",
      "Övergångsfakturor: markera vilka som redan är bokförda i gamla metoden",
      "Momsen får varken dubbelredovisas eller tappas i övergången — stäm av momsrapporterna runt skiftet",
      "Dokumentera bytet som bokslutsbilaga"
    ],
    sources: ["https://support.fortnox.se/produkthjalp/bokforing/att-valja-bokforingsmetod-faktureringsmetoden-eller-kontantmetoden"]
  },
  {
    id: "utlandsk-moms",
    title: "Utländsk moms på kvitto/faktura (hotell, bränsle, mässor utomlands)",
    keywords: ["utländsk moms", "foreign vat", "hotell utomlands", "vat refund", "moms tyskland", "mervärdesskatt utlandet"],
    category: "utrikeshandel & moms",
    explanation: "Utländsk moms är ALDRIG svensk ingående moms — lyft den inte på 2641. Bokför hela bruttobeloppet som kostnad. Vill du återkräva EU-moms görs det via Skatteverkets e-tjänst för momsåterbetalning inom EU (ansökan senast 30 september året efter) — först då bokas fordran.",
    rows: [
      { account: "5831", side: "D", amount: "HELA beloppet inkl utländsk moms (kostnadskonto efter art)" },
      { account: "1930", side: "K", amount: "samma belopp (alt 2890 kort)" }
    ],
    caveats: [
      "Vid faktisk återbetalningsansökan: D 1680 fordran / K kostnadskontot (för momsdelen)",
      "Minimibelopp och kvittokrav per land i EU-återbetalningen; utanför EU krävs lokala förfaranden",
      "Om säljaren FELAKTIGT debiterat sitt lands moms på något som skulle varit omvänd skattskyldighet: begär rättad faktura i stället"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/kopavarorochtjanster/momsaterbetalninginomeu.4.18e1b10334ebe8bc80003881.html"]
  },
  {
    id: "momsfri-forsaljning",
    title: "Momsfri försäljning (undantagen omsättning)",
    keywords: ["momsfri försäljning", "undantagen", "vat exempt", "sjukvård", "utbildning", "momsfritt"],
    category: "moms",
    explanation: "Momsfri (undantagen) omsättning — sjukvård, tandvård, viss utbildning, finansiella tjänster, försäkring, momsfri lokaluthyrning — faktureras utan moms och bokförs på eget intäktskonto UTAN momskod (t.ex. 3004 eller eget 30xx-konto). VIKTIGT: momsfri ≠ 0 % export/EU — undantagen omsättning ger normalt INGEN avdragsrätt för ingående moms på relaterade kostnader.",
    rows: [
      { account: "1510", side: "D", amount: "fakturabeloppet (ingen moms)" },
      { account: "3004", side: "K", amount: "samma belopp", description: "Eget momsfritt intäktskonto (momsdeklaration ruta 42)" }
    ],
    caveats: [
      "Blandad verksamhet uppstår om du också har momspliktig försäljning → proportionera ingående moms",
      "Export/EU-försäljning är KVALIFICERAT undantagen (0 % med bibehållen avdragsrätt) — annan sak",
      "Fakturan ska ange grunden för momsfriheten"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/saljavarorochtjanster/momsfriforsaljning.4.61589f801118cb2b7b280006183.html"]
  },

  // ───────────────────── LAGER 2 (granskade tillägg) ─────────────────────
  {
    id: "tjanstepension",
    title: "Tjänstepension och särskild löneskatt på pensionskostnader",
    keywords: ["tjänstepension", "pension", "pensionsförsäkring", "särskild löneskatt", "slp", "7410", "7533", "2514"],
    category: "lön & personal",
    explanation: "Premier till tjänstepension bokförs som personalkostnad när premien faktureras eller betalas. På pensionskostnaden ska arbetsgivaren normalt boka särskild löneskatt på pensionskostnader (SLP) som upplupen skatt/skuld, inte arbetsgivaravgift. Detta är extra viktigt i bokslut eftersom obokad SLP ger för lågt resultat och för låg skatteskuld.",
    rows: [
      { account: "7410", side: "D", amount: "pensionspremie exkl. eventuell moms", description: "Pensionsförsäkringspremier" },
      { account: "2440", side: "K", amount: "fakturabelopp (alt 1930 vid direktbetalning)" },
      { account: "7533", side: "D", amount: "24,26 % × avdragsgill pensionskostnad (2026)", description: "Särskild löneskatt på pensionskostnader" },
      { account: "2514", side: "K", amount: "samma SLP-belopp", description: "Beräknad särskild löneskatt på pensionskostnader" }
    ],
    caveats: [
      "SLP är 24,26 % (2026) och bokas normalt löpande eller senast i bokslut",
      "Pensionskostnader har särskilda skattemässiga avdragsramar; kontrollera vid höga premier, direktpension eller ägare/företagsledare",
      "Premier till pensionsförsäkring är normalt momsfria — ingen 2641-rad om fakturan saknar moms"
    ],
    sources: ["https://www.skatteverket.se/privat/skatter/beloppochprocent/2026.4.1522bf3f19aea8075ba21.html", "https://www.bokforingstips.se/artikel/bokforing/pensionsforsakringar.aspx"],
  },
  {
    id: "personalutbildning",
    title: "Personalutbildning, kurs och konferens",
    keywords: ["utbildning", "kurs", "konferens", "personalutbildning", "kompetensutveckling", "7610", "7631", "staff training"],
    category: "lön & personal",
    explanation: "Utbildning som har tydlig koppling till arbetet är normalt avdragsgill personalkostnad och ingen skattepliktig förmån. Kursavgift, kursmaterial och resa/logi bokförs efter art. Intern konferens kan vara utbildning, intern representation eller en blandning — syfte och program avgör.",
    rows: [
      { account: "7610", side: "D", amount: "kursavgift/netto", description: "Utbildning" },
      { account: "2641", side: "D", amount: "svensk debiterad moms om avdragsgill" },
      { account: "2440", side: "K", amount: "brutto (alt 1930)" }
    ],
    caveats: [
      "Utbildningen ska vara till nytta för verksamheten; ren privat utbildning är förmån/lön eller ej avdragsgill",
      "Mat under konferens kan falla under representation/kostförmån/traktamente — dela upp fakturan",
      "Hotell/resa bokförs separat på 58xx med moms efter fakturan"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/utbildning.aspx", "https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/utbildning.4.7459477810df5bccdd4800014391.html"],
  },
  {
    id: "mobil-telefon-internet",
    title: "Mobiltelefon, abonnemang och internet i tjänsten",
    keywords: ["mobil", "telefon", "abonnemang", "internet", "bredband", "6212", "6230", "förmån", "phone", "subscription"],
    category: "inköp & kostnader",
    explanation: "Telefon och internet som behövs i verksamheten bokförs normalt som telekommunikation/datakommunikation. Privat användning kan vara skattefri om utrustningen/abonnemanget är av väsentlig betydelse för arbetet, förmånen är svår att skilja från nyttan i jobbet och värdet är begränsat. Saknas arbetsbehov blir privat del förmån eller ej avdragsgill.",
    rows: [
      { account: "6212", side: "D", amount: "mobilabonnemang/netto", description: "Mobiltelefon" },
      { account: "6230", side: "D", amount: "bredband/internet/netto", description: "Datakommunikation" },
      { account: "2641", side: "D", amount: "svensk moms om avdragsgill" },
      { account: "2440", side: "K", amount: "brutto (alt 1930)" }
    ],
    caveats: [
      "Dokumentera varför abonnemanget behövs i arbetet, särskilt för ägare/företagsledare",
      "Hårdvara som mobil/dator kan vara förbrukningsinventarie (5410) eller anläggningstillgång beroende på pris/livslängd",
      "EU/SaaS-telekomtjänster kan kräva omvänd moms i stället för svensk moms"
    ],
    sources: ["https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/telefon.4.7459477810df5bccdd4800014396.html", "https://www.bokforingstips.se/artikel/bokforing/telefon.aspx"],
  },
  {
    id: "anstallds-utlagg",
    title: "Anställds utlägg — ersättning mot kvitto",
    keywords: ["utlägg", "anställd", "expense claim", "2820", "2893", "kvitto", "ersättning"],
    category: "lön & personal",
    explanation: "När en anställd betalar en företagskostnad privat bokas kostnaden och eventuell avdragsgill moms precis som vanligt, men mot skuld till anställd i stället för bank. När ersättningen betalas ut nollas skulden mot 1930. Detta är inte lön om det är ett korrekt utlägg för arbetsgivarens räkning.",
    rows: [
      { account: "6110", side: "D", amount: "netto (kostnadskonto efter art)" },
      { account: "2641", side: "D", amount: "ingående moms om kvittot uppfyller momskraven" },
      { account: "2820", side: "K", amount: "brutto", description: "Kortfristiga skulder till anställda" }
    ],
    caveats: [
      "Utbetalning: D 2820 / K 1930",
      "Saknas kvitto/faktura med momsuppgifter: bokför kostnaden om underlag räcker, men lyft inte moms",
      "Ägare i AB kan också bokas på 2893/2890 beroende på kontoplan; EF använder 2018 egen insättning"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/utlagg-anstaellda.aspx"],
  },
  {
    id: "lokalhyra",
    title: "Lokalhyra — med eller utan frivillig moms",
    keywords: ["lokalhyra", "hyra", "kontor", "lager", "5010", "frivillig skattskyldighet", "rent"],
    category: "inköp & kostnader",
    explanation: "Hyra för lokal bokförs normalt på 5010. Lokaluthyrning är momsfri om hyresvärden inte är frivilligt skattskyldig; då finns ingen moms att lyfta. Om fakturan har korrekt debiterad frivillig moms bokas nettohyra på 5010 och ingående moms på 2641.",
    rows: [
      { account: "5010", side: "D", amount: "hyra exkl. moms, eller hela hyran om momsfri" },
      { account: "2641", side: "D", amount: "moms endast om hyresvärden debiterat moms korrekt" },
      { account: "2440", side: "K", amount: "brutto (alt 1930)" }
    ],
    caveats: [
      "Förskottsbetald hyra som avser nästa period/år periodiseras normalt på 1710",
      "Lyft aldrig moms på lokalhyra om fakturan saknar moms eller hyresvärden inte har frivillig skattskyldighet",
      "Garage/parkeringsplats och bostadshyra kan ha andra regler — bedöm separat"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/sarskildamomsregler/fastigheter/frivilligskattskyldighetforuthyrningavverksamhetslokaler.4.18e1b10334ebe8bc80005085.html", "https://www.bokforingstips.se/artikel/bokforing/lokalhyra.aspx"],
  },
  {
    id: "deposition-lokal",
    title: "Deposition för lokalhyra",
    keywords: ["deposition", "hyresdeposition", "lokal", "1689", "1383", "säkerhet", "deposit"],
    category: "inköp & kostnader",
    explanation: "En deposition är normalt inte en kostnad när den betalas, utan en fordran på hyresvärden tills den återbetalas eller tas i anspråk. Bokför den därför på ett fordranskonto i stället för 5010. Om hyresvärden senare behåller depositionen för obetald hyra eller skada bokas den då om till rätt kostnad.",
    rows: [
      { account: "1689", side: "D", amount: "betald deposition", description: "Övriga kortfristiga fordringar (alt. 1383 långfristig deposition)" },
      { account: "1930", side: "K", amount: "samma belopp" }
    ],
    caveats: [
      "Ingen moms på ren deposition",
      "Återbetalning: D 1930 / K 1689",
      "Om depositionen kvittas mot hyra/skada: D 5010/5170 (+ ev. 2641 om korrekt momsunderlag finns) / K 1689"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/depositioner.aspx"],
  },
  {
    id: "bankavgifter",
    title: "Bankavgifter, kortavgifter och betalningskostnader",
    keywords: ["bankavgift", "kortavgift", "bankkostnad", "6570", "momsfri", "payment fee", "bank fee"],
    category: "inköp & kostnader",
    explanation: "Bankens avgifter, kontoavgifter och kortinlösen-/betalningsavgifter bokförs normalt på 6570. Finansiella tjänster är ofta momsfria, så de saknar vanligtvis ingående moms. Betalväxelavgifter från Stripe/Zettle/Klarna hanteras liknande men ska stämmas mot avräkningsrapporten.",
    rows: [
      { account: "6570", side: "D", amount: "bank-/betalningsavgift" },
      { account: "1930", side: "K", amount: "draget belopp från bank" }
    ],
    caveats: [
      "Om leverantören faktiskt debiterar svensk moms på en separat administrativ tjänst kan 2641 förekomma — följ fakturan",
      "Blanda inte ihop bankavgift med ränta: räntekostnad bokförs på 84xx",
      "Betalväxlar: bokför bruttoförsäljning mot 1580 och avgiften separat på 6570"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/bankavgifter.aspx"],
  },
  {
    id: "forsakringspremie",
    title: "Företagsförsäkring och andra försäkringspremier",
    keywords: ["försäkring", "försäkringspremie", "företagsförsäkring", "6310", "momsfri", "insurance"],
    category: "inköp & kostnader",
    explanation: "Företagsförsäkring bokförs normalt som försäkringskostnad på 6310. Försäkringspremier är normalt momsfria och har därför ingen ingående moms. Avser premien flera räkenskapsår periodiseras den del som hör till nästa år som förutbetald kostnad.",
    rows: [
      { account: "6310", side: "D", amount: "premie för aktuell period" },
      { account: "1730", side: "D", amount: "del som avser nästa år (vid periodisering)" },
      { account: "2440", side: "K", amount: "fakturabelopp (alt 1930)" }
    ],
    caveats: [
      "Ingen 2641-rad om fakturan saknar moms",
      "Ersättning från försäkringsbolag bokförs separat som momsfri intäkt, normalt 3994",
      "K2-väsentlighet kan göra att mindre poster inte periodiseras"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/forsakringspremier.aspx"],
  },
  {
    id: "kundforskott",
    title: "Kundförskott och förskottsbetalning från kund",
    keywords: ["kundförskott", "förskott kund", "2420", "förskottsbetalning", "advance payment", "prepayment"],
    category: "försäljning & betalväxlar",
    explanation: "Förskott från kund bokförs normalt som skuld tills varan/tjänsten levereras eller faktureras färdigt. Om förskottet avser en bestämd momspliktig leverans ska moms normalt redovisas när förskottet tas emot eller faktureras. Vid leverans/faktura bokas skulden bort mot försäljningen.",
    rows: [
      { account: "1930", side: "D", amount: "inbetalt förskott" },
      { account: "2420", side: "K", amount: "nettoförskott exkl. moms", description: "Förskott från kunder" },
      { account: "2611", side: "K", amount: "utgående moms om förskottet är momspliktigt" }
    ],
    caveats: [
      "Om förskottet är otydligt/återbetalningsbart utan bestämd leverans kan momstidpunkten kräva särskild bedömning",
      "När slutfakturan skapas: boka D 2420 mot försäljningskonto eller matcha som delbetalning beroende på systemflöde",
      "Kontantmetoden ändrar inte att moms på förskott kan uppkomma vid betalning"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/forskott-fran-kunder.aspx", "https://www.skatteverket.se/foretag/moms/saljavarorochtjanster.4.18e1b10334ebe8bc80005418.html"],
  },
  {
    id: "leverantorsforskott",
    title: "Förskott till leverantör",
    keywords: ["leverantörsförskott", "förskott leverantör", "1480", "prepayment supplier", "handpenning"],
    category: "inköp & kostnader",
    explanation: "Förskott till leverantör är normalt en fordran tills leverantören levererar eller fakturerar slutligt. Bokför därför betalningen på 1480/1684 i stället för direkt kostnad. Moms får bara lyftas om du har en korrekt faktura/förskottsfaktura med moms.",
    rows: [
      { account: "1480", side: "D", amount: "förskott exkl. eventuell moms", description: "Förskott till leverantörer" },
      { account: "2641", side: "D", amount: "moms endast om korrekt momsunderlag finns" },
      { account: "1930", side: "K", amount: "utbetalt belopp" }
    ],
    caveats: [
      "Vid leverans/slutfaktura bokas förskottet bort mot kostnad/tillgång och leverantörsskuld",
      "Ingen moms på ren deposition eller handpenning utan momsunderlag",
      "Förskott i utländsk valuta kan ge kursdifferens vid slutreglering"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/forskott-till-leverantorer.aspx"],
  },
  {
    id: "kreditfaktura-kund",
    title: "Kreditfaktura till kund",
    keywords: ["kreditfaktura", "kundkredit", "retur", "återbetalning kund", "credit invoice", "refund"],
    category: "försäljning & betalväxlar",
    explanation: "En kreditfaktura till kund bokförs som en spegelvänd kundfaktura: försäljning och utgående moms minskas och kundfordran minskar. Om kunden redan betalat bokas återbetalningen mot 1930. Kreditfakturan ska hänvisa till ursprungsfakturan när den rättar pris, moms eller leverans.",
    rows: [
      { account: "3001", side: "D", amount: "netto som krediteras (alt 3041 tjänster)" },
      { account: "2611", side: "D", amount: "utgående moms som krediteras" },
      { account: "1510", side: "K", amount: "brutto kreditbelopp" }
    ],
    caveats: [
      "Återbetalning efter betald faktura: D 1510 / K 1930 när pengarna går ut, om kreditfakturan skapat negativ kundfordran",
      "Om krediten gäller betalväxel/marketplace måste även 1580/avräkningsrapporten matchas",
      "Ändra inte originalfakturan i efterhand om den redan är bokförd — skapa kredit/rättelse"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/kreditfaktura", "https://www.bokforingstips.se/artikel/bokforing/kreditfakturor.aspx"],
  },
  {
    id: "kreditfaktura-leverantor",
    title: "Kreditfaktura från leverantör",
    keywords: ["leverantörskredit", "kreditfaktura leverantör", "återbetalning", "supplier credit", "2440"],
    category: "inköp & kostnader",
    explanation: "En kreditfaktura från leverantör spegelvänder den ursprungliga leverantörsfakturan: kostnad och ingående moms minskas och leverantörsskulden minskar. Om fakturan redan är betald bokas återbetalningen mot bank eller kvittas mot nästa faktura.",
    rows: [
      { account: "2440", side: "D", amount: "brutto kreditbelopp" },
      { account: "6110", side: "K", amount: "netto som krediteras (samma kostnadskonto som originalet)" },
      { account: "2641", side: "K", amount: "ingående moms som krediteras" }
    ],
    caveats: [
      "Matcha alltid mot ursprungsfakturan så kostnadskonto och momssats blir rätt",
      "Återbetalning: D 1930 / K 2440 om kreditfakturan skapat fordran på leverantören",
      "EU/omvänd moms-krediter ska även spegelvända beräknad utgående/ingående moms"
    ],
    sources: ["https://www.fortnox.se/fortnox-foretagsguide/bokforingstips/kreditfaktura", "https://www.bokforingstips.se/artikel/bokforing/kreditfakturor.aspx"],
  },
  {
    id: "varulager-bokslut",
    title: "Varulager vid bokslut — inventering och lagerförändring",
    keywords: ["varulager", "lagerinventering", "lagerförändring", "1460", "4960", "inventory", "bokslut"],
    category: "periodisering & bokslut",
    explanation: "Vid bokslut ska varor som finns kvar i lager tas upp som tillgång och årets kostnad justeras. Om lagret ökar bokas ökningen som tillgång på 1460 och kostnaden minskar via 4960. Om lagret minskar görs motsatt bokning. Värdera normalt till lägsta av anskaffningsvärde och nettoförsäljningsvärde.",
    rows: [
      { account: "1460", side: "D", amount: "lagerökning jämfört med föregående bokslut", description: "Varulager" },
      { account: "4960", side: "K", amount: "samma belopp", description: "Förändring av lager av handelsvaror" }
    ],
    caveats: [
      "Lagerminskning bokas omvänt: D 4960 / K 1460",
      "Inventeringslista ska sparas som bokslutsunderlag: antal, artikel, värde och värderingsprincip",
      "Inkurans: skattemässigt får lagret alternativt tas upp till 97 % av totala anskaffningsvärdet (schablonregeln, gäller inte fastigheter/värdepapper); verklig inkurans skrivs ned per artikel. Moms påverkas normalt inte av lageromföringen"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/varulager.aspx", "https://www.bfn.se/redovisningsregler/vagledningar/k2-arsredovisning-i-mindre-foretag/"],
  },
  {
    id: "pagaende-arbeten",
    title: "Pågående arbeten för annans räkning",
    keywords: ["pågående arbete", "pagaende arbeten", "1620", "4970", "entreprenad", "projekt", "work in progress", "wip"],
    category: "periodisering & bokslut",
    explanation: "Pågående uppdrag som inte är färdigfakturerade vid bokslut kan behöva tas upp som tillgång och intäkt/kostnadsjustering. För löpande räkning och fastprisuppdrag skiljer sig K2/K3 och skatteregler åt. Den praktiska bokningen är ofta D 1620 Pågående arbeten / K 4970 Förändring av pågående arbeten eller intäktskonto, beroende på kontoplan och metod.",
    rows: [
      { account: "1620", side: "D", amount: "aktiverat värde av upparbetat ej fakturerat arbete" },
      { account: "4970", side: "K", amount: "samma belopp (alt. lämpligt intäktskonto enligt princip)" }
    ],
    caveats: [
      "K2/K3 och uppdragstyp avgör om färdigställandemetod eller successiv vinstavräkning används",
      "Fakturera efter bokslut: boka bort 1620 så intäkten inte dubbelräknas",
      "Bygg/entreprenadprojekt kräver ofta projektuppföljning och avstämning per uppdrag"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/pagaende-arbeten.aspx", "https://www.bfn.se/redovisningsregler/vagledningar/k2-arsredovisning-i-mindre-foretag/"],
  },
  {
    id: "rot-rut-faktura",
    title: "ROT/RUT-faktura — kunddel och fordran på Skatteverket",
    keywords: ["rot", "rut", "grön teknik", "skattereduktion", "1513", "hushållsarbete", "faktura"],
    category: "försäljning & betalväxlar",
    explanation: "Vid ROT/RUT faktureras kunden bara sin del medan resten blir en fordran på Skatteverket. Försäljning och moms bokförs på hela arbetsersättningen enligt fakturan; kundens betalning och Skatteverkets utbetalning matchas mot separata fordringar. Använd gärna ett separat konto, t.ex. 1513, för ansökt skattereduktion.",
    rows: [
      { account: "1510", side: "D", amount: "kundens del att betala" },
      { account: "1513", side: "D", amount: "ROT/RUT-belopp att begära från Skatteverket", description: "Fordran skattereduktion" },
      { account: "3041", side: "K", amount: "försäljning exkl. moms på hela tjänsten" },
      { account: "2611", side: "K", amount: "utgående moms på hela momsunderlaget" }
    ],
    caveats: [
      "2026: RUT = 50 % av arbetskostnaden, ROT = 30 %; gemensamt tak 75 000 kr/person/år varav max 50 000 kr ROT. Grön teknik: 15 % solceller / 50 % batteri+laddbox (där även material räknas)",
      "Avdraget gäller ENDAST arbetskostnad (utom grön teknik) — material, resor och maskinhyra särredovisas på fakturan utan avdrag",
      "Trädgård: RUT = underhåll (gräsklippning, häckklippning, beskärning, ogräsrensning, trädfällning, snöskottning). INTE RUT: nyanläggning, murar, staket, plattläggning, ny gräsmatta — vissa markarbeten i direkt anslutning till bostaden kan i stället ge ROT",
      "Kräver kundens personnummer (ROT dessutom fastighetsbeteckning/BRF-uppgifter) och att kunden äger/bor i bostaden; ansök hos Skatteverket senast 31 januari året efter kundens betalning",
      "När kunden betalar: D 1930 / K 1510. När Skatteverket betalar: D 1930 / K 1513. Vid avslag: fakturera kunden mellanskillnaden eller boka kundförlust",
      "Använd fakturans husarbetsfunktion (fakturamodellen); arbetstyp och timmar rapporteras per ärende i ansökan till Skatteverket"
    ],
    sources: ["https://www.skatteverket.se/foretag/skatterochavdrag/rotochrut.4.2ef18e6a125660db8b080002674.html", "https://www.faronline.se/dokument/rattserien/redovisa-ratt/h/rr_hushallsarbete/", "https://support.speedledger.se/hc/sv/articles/203129075"],
  },
  {
    id: "dagskassa",
    title: "Dagskassa — kontant, kort och Swish i butik",
    keywords: ["dagskassa", "kassa", "kontant", "kort", "swish", "1910", "1580", "kassaregister", "daily sales"],
    category: "försäljning & betalväxlar",
    explanation: "Dagskassan bokför dagens bruttoförsäljning uppdelad på betalmedel och momssatser. Kontanter går mot 1910, kort/Swish/betalväxel mot 1580 tills avräkning kommer, och försäljningen bokas netto med utgående moms. Avräkningsrapporten nollar sedan 1580 mot bank och avgift.",
    rows: [
      { account: "1910", side: "D", amount: "kontant försäljning brutto" },
      { account: "1580", side: "D", amount: "kort/Swish/betalväxel brutto" },
      { account: "3001", side: "K", amount: "nettoförsäljning 25 % (byt konto per momssats)" },
      { account: "2611", side: "K", amount: "utgående moms 25 % (byt momskonto per momssats)" }
    ],
    caveats: [
      "Stäm av 1910 mot faktisk kassabehållning och 1580 mot avräkningsrapport",
      "Olika momssatser bör ha olika försäljningskonton/momskonton",
      "Kassaregisterkrav kan gälla vid kontant/kortbetalning till konsument"
    ],
    sources: ["https://www.skatteverket.se/foretag/kassaregister.4.69ef368911e1304a62580001247.html", "https://www.bokforingstips.se/artikel/bokforing/dagskassa.aspx"],
  },
  {
    id: "factoring",
    title: "Factoring — belåning eller försäljning av kundfakturor",
    keywords: ["factoring", "fakturabelåning", "sälja faktura", "fakturaköp", "1510", "6570", "6064"],
    category: "lån & finans",
    explanation: "Vid factoring måste du skilja på fakturabelåning (kundfordran finns ofta kvar och lån/skuld uppstår) och fakturaköp utan regress (kundfordran säljs). Praktiskt bokas utbetalningen mot bank, avgiften som kostnad och kvarvarande/överlåten kundfordran mot 1510. Exakt konto beror på avtalet och om avgiften är finansiell momsfri avgift eller momsbelagd administrativ tjänst.",
    rows: [
      { account: "1930", side: "D", amount: "netto utbetalt från factoringbolag" },
      { account: "6570", side: "D", amount: "factoring-/finansavgift (ofta momsfri)" },
      { account: "1510", side: "K", amount: "kundfordran som regleras/överlåts" }
    ],
    caveats: [
      "Vid belåning med regress kan skuld till factoringbolag behöva bokas på 28xx/23xx i stället för att ta bort 1510 helt",
      "Om factoringbolaget debiterar moms på administrativ avgift: bokför moms enligt fakturan",
      "Stäm av factoringreskontra mot kundreskontra så kundförluster/återköp inte tappas"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/factoring.aspx"],
  },
  {
    id: "bransle-foretagsbil",
    title: "Bränsle, laddning och driftkostnader för företagsbil",
    keywords: ["bränsle", "diesel", "bensin", "laddning", "företagsbil", "5611", "5612", "5613", "driftkostnad"],
    category: "fordon",
    explanation: "Driftkostnader för bil i verksamheten bokförs löpande på fordonskonton: bränsle, service, reparation, fordonsskatt, försäkring och trängselskatt efter art. Till skillnad från köp/leasing av personbil är moms på driftkostnader normalt avdragsgill om bilen används i momspliktig verksamhet. Privat körning eller drivmedelsförmån hanteras i lön/AGI.",
    rows: [
      { account: "5611", side: "D", amount: "bränsle/laddning netto", description: "Drivmedel personbilar" },
      { account: "2641", side: "D", amount: "svensk moms om avdragsgill" },
      { account: "2440", side: "K", amount: "brutto (alt 1930/företagskort)" }
    ],
    caveats: [
      "Drivmedelsförmån: anställd beskattas normalt för 120 % av marknadsvärdet, medan AGA-underlaget är 100 %",
      "Fordonsskatt/trängselskatt saknar normalt moms; service/reparation har moms",
      "Körjournal krävs för att skilja tjänste- och privatkörning vid förmånsbil"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/kopavarorochtjanster/kopavarorellertjanstertillforetaget.4.7459477810df5bccdd480005156.html", "https://www.skatteverket.se/foretag/arbetsgivare/lonochersattning/formaner/bilforman/drivmedelsforman.4.3016b5d91791bf546791a89.html"],
  },
  {
    id: "fastighetsunderhall-forbattring",
    title: "Fastighetsreparation, underhåll eller förbättring",
    keywords: ["fastighet", "reparation", "underhåll", "förbättring", "1110", "5170", "byggnad", "renovering"],
    category: "periodisering & bokslut",
    explanation: "Löpande reparation och underhåll på verksamhetsfastighet kostnadsförs normalt direkt, medan ny-, till- och ombyggnad eller standardhöjande förbättring aktiveras på byggnad/markanläggning och skrivs av. Gränsdragningen påverkar resultat, skatt och bokslut kraftigt. Dela upp fakturor om de innehåller både underhåll och förbättring.",
    rows: [
      { account: "5170", side: "D", amount: "reparation/underhåll som kostnadsförs direkt" },
      { account: "1110", side: "D", amount: "standardhöjande del som aktiveras (alternativ rad)" },
      { account: "2641", side: "D", amount: "moms om momspliktig verksamhet och avdragsrätt finns" },
      { account: "2440", side: "K", amount: "brutto" }
    ],
    caveats: [
      "Aktiverad byggnadsutgift skrivs av enligt byggnadstyp/nyttjandeperiod, inte som vanlig inventarie",
      "Bostadsdel, blandad verksamhet och frivillig hyresmoms kan begränsa momsavdraget",
      "ROT/RUT gäller normalt inte företagets egna verksamhetsfastigheter på samma sätt som privatpersoners arbeten"
    ],
    sources: ["https://www.bokforingstips.se/artikel/bokforing/reparationer-och-underhall.aspx", "https://www.bokforingstips.se/artikel/bokforing/byggnader.aspx"],
  },
  {
    id: "moms-ratta-period",
    title: "Rätta moms i fel period eller fel momsbelopp",
    keywords: ["rätta moms", "fel moms", "momsperiod", "omprövning", "momsdeklaration", "correction"],
    category: "rättelser",
    explanation: "Fel moms ska rättas på ett spårbart sätt: bokför ändringsverifikation i redovisningen och lämna rättad momsdeklaration/omprövning när felet påverkar en redan deklarerad period. Små interna omföringar får inte dölja att momsrapporten för en tidigare period var fel. Rättelsen ska visa ursprungligt fel, rätt konto och rätt period.",
    rows: [
      { account: "2611", side: "D", amount: "för mycket redovisad utgående moms (om felet minskar moms)" },
      { account: "2641", side: "K", amount: "för mycket lyft ingående moms (om felet minskar avdrag)" },
      { account: "2650", side: "D", amount: "motkonto vid omföring mot momsredovisning, beroende på feltyp" }
    ],
    caveats: [
      "Raderna ovan är principrader — exakt D/K beror på om utgående moms, ingående moms, försäljning eller kostnad var fel",
      "Felaktigt debiterad moms på leverantörsfaktura får normalt inte lyftas; begär kredit/ny faktura",
      "Dokumentera varför rättelsen görs och hänvisa till verifikationsnummer/faktura"
    ],
    sources: ["https://www.skatteverket.se/foretag/moms/deklareramoms/andraenredovisadmomsdeklaration.4.18e1b10334ebe8bc80005304.html", "https://www.bokforingstips.se/artikel/bokforing/rattelser.aspx"],
  },
  {
    id: "ef-egenavgifter-bokslut",
    title: "Enskild firma — egenavgifter och årets resultat",
    keywords: ["enskild firma", "egenavgifter", "2019", "2012", "årsbokslut", "schablonavdrag", "sole trader"],
    category: "eget kapital & ägare",
    explanation: "I enskild firma beskattas ägaren privat för näringsverksamhetens resultat. Egenavgifter beräknas i deklarationen, och bokföringen hanterar egna skatter/skattekonto via eget kapital-konton, inte 1630/2710/2731 som i AB. Uttag är inte lön och ger ingen lönekostnad i firman.",
    rows: [
      { account: "2013", side: "D", amount: "egna uttag under året" },
      { account: "1930", side: "K", amount: "uttaget belopp" }
    ],
    caveats: [
      "F-skatt och privata skatter bokförs normalt mot 2012/2018, inte som kostnad",
      "Ägaren kan inte få skattefri milersättning/lön från sin EF; avdrag görs i näringsverksamheten",
      "Egenavgifter och schablonavdrag hanteras primärt i NE-bilagan — kontrollera med deklarationsprogram"
    ],
    sources: ["https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/enskildnaringsverksamhet.4.361dc8c15312eff6fd13f.html", "https://www.bokforingstips.se/artikel/bokforing/egenavgifter.aspx"],
  }
];

/** Simple keyword search over the catalog. */
export function searchGuides(query: string, limit = 5): BookingGuide[] {
  const terms = query
    .toLowerCase()
    .split(/[^a-zåäö0-9:]+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return [];

  const scored = BOOKING_GUIDES.map((g) => {
    const haystackStrong = (g.title + " " + g.keywords.join(" ")).toLowerCase();
    const haystackWeak = (g.explanation + " " + g.category + " " + g.caveats.join(" ")).toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (haystackStrong.includes(t)) score += 3;
      else if (haystackWeak.includes(t)) score += 1;
    }
    return { g, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.g);
}
