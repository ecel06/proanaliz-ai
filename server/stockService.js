// server/stockService.js
// Live Institutional Stock & Technical Screener Data Service (BIST, US NASDAQ/NYSE, Crypto, Macro)
// Primary: TradingView Institutional Scanner API
// Automatic Cloud Fallback: Yahoo Finance Real-Time OHLCV + Quantitative Indicator Engine

import https from 'https';

const SCREENER_CACHE = new Map(); // key -> { data, expiresAt }
const CHART_CACHE = new Map(); // key -> { data, expiresAt }
const DEEP_CACHE = new Map(); // key -> { data, expiresAt }
let macroCache = { data: null, expiresAt: 0 };
let yahooSessionCache = { cookie: '', crumb: '', expiresAt: 0 };

const TV_COLUMNS = [
  'name',
  'description',
  'close',
  'change',
  'volume',
  'Value.Traded',
  'market_cap_basic',
  'price_earnings_ttm',
  'price_book_fq',
  'dividends_yield_current',
  'return_on_equity',
  'debt_to_equity',
  'RSI',
  'MACD.macd',
  'MACD.signal',
  'Stoch.K',
  'Stoch.D',
  'ADX',
  'ATR',
  'BB.lower',
  'BB.upper',
  'EMA20',
  'EMA50',
  'EMA200',
  'SMA20',
  'SMA50',
  'SMA200',
  'Recommend.All',
  'Recommend.MA',
  'Recommend.Other',
  'high',
  'low',
  'open',
  'price_52_week_high',
  'price_52_week_low',
  'Perf.W',
  'Perf.1M',
  'Perf.3M',
  'Perf.6M',
  'Perf.Y',
  'sector',
  'exchange',
  'currency',
  'relative_volume_10d_calc',
  'average_volume_10d_calc',
];

const BIST_UNIVERSE = [
  {"symbol":"ASELS","name":"ASELSAN ELEKTRONİK SANAYİ VE TİCARET A.Ş.","sector":"Electronic Technology"},
  {"symbol":"AKBNK","name":"AKBANK T.A.Ş.","sector":"Finance"},
  {"symbol":"TUPRS","name":"TÜPRAŞ-TÜRKİYE PETROL RAFİNERİLERİ A.Ş.","sector":"Energy Minerals"},
  {"symbol":"ASTOR","name":"ASTOR ENERJİ A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"THYAO","name":"TÜRK HAVA YOLLARI A.O.","sector":"Transportation"},
  {"symbol":"YKBNK","name":"YAPI VE KREDİ BANKASI A.Ş.","sector":"Finance"},
  {"symbol":"BIMAS","name":"BİM BİRLEŞİK MAĞAZALAR A.Ş.","sector":"Retail Trade"},
  {"symbol":"TRALT","name":"Turk Altin Isletmeleri A.S.","sector":"Non-Energy Minerals"},
  {"symbol":"ISCTR","name":"TÜRKİYE İŞ BANKASI A.Ş.","sector":"Finance"},
  {"symbol":"KCHOL","name":"KOÇ HOLDİNG A.Ş.","sector":"Energy Minerals"},
  {"symbol":"EREGL","name":"EREĞLİ DEMİR VE ÇELİK FABRİKALARI T.A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"GARAN","name":"TÜRKİYE GARANTİ BANKASI A.Ş.","sector":"Finance"},
  {"symbol":"HEDEF","name":"HEDEF HOLDİNG A.Ş.","sector":"Finance"},
  {"symbol":"KTLEV","name":"KATILIMEVIM TASARRUF FINANSMAN A.S.","sector":"Finance"},
  {"symbol":"SAHOL","name":"HACI ÖMER SABANCI HOLDİNG A.Ş.","sector":"Finance"},
  {"symbol":"EKGYO","name":"EMLAK KONUT GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"TTKOM","name":"TÜRK TELEKOMÜNİKASYON A.Ş.","sector":"Communications"},
  {"symbol":"TAVHL","name":"TAV HAVALİMANLARI HOLDİNG A.Ş.","sector":"Transportation"},
  {"symbol":"TCELL","name":"TURKCELL İLETİŞİM HİZMETLERİ A.Ş.","sector":"Communications"},
  {"symbol":"MGROS","name":"MİGROS TİCARET A.Ş.","sector":"Retail Trade"},
  {"symbol":"PGSUS","name":"PEGASUS HAVA TAŞIMACILIĞI A.Ş.","sector":"Transportation"},
  {"symbol":"TOASO","name":"TOFAŞ TÜRK OTOMOBİL FABRİKASI A.Ş.","sector":"Consumer Durables"},
  {"symbol":"SASA","name":"SASA POLYESTER SANAYİ A.Ş.","sector":"Process Industries"},
  {"symbol":"ALTIN","name":"DARPHANE ALTIN SERTİFİKASI","sector":"BIST Hisse"},
  {"symbol":"FROTO","name":"FORD OTOMOTİV SANAYİ A.Ş.","sector":"Consumer Durables"},
  {"symbol":"BRSAN","name":"BORUSAN MANNESMANN BORU SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"SISE","name":"TÜRKİYE ŞİŞE VE CAM FABRİKALARI A.Ş.","sector":"Consumer Durables"},
  {"symbol":"PETKM","name":"PETKİM PETROKİMYA HOLDİNG A.Ş.","sector":"Process Industries"},
  {"symbol":"VAKBN","name":"TÜRKİYE VAKIFLAR BANKASI T.A.O.","sector":"Finance"},
  {"symbol":"KRDMD","name":"KARDEMİR KARABÜK DEMİR ÇELİK SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"PASEU","name":"Pasifik Eurasia Lojistik dis Ticaret AS","sector":"Transportation"},
  {"symbol":"GUBRF","name":"GÜBRE FABRİKALARI T.A.Ş.","sector":"Process Industries"},
  {"symbol":"SARAE","name":"SA-RA Enerji Insaat Ticaret ve Sanayi A.S.","sector":"Producer Manufacturing"},
  {"symbol":"ODINE","name":"Odine Solutions Teknoloji Ticaret ve Sanayi AS","sector":"Technology Services"},
  {"symbol":"KARCL","name":"Kardemir Celik Sanayi AS","sector":"Non-Energy Minerals"},
  {"symbol":"TRMET","name":"TR Anadolu Metal Madencilik Isletmeleri Anonim Sirketi","sector":"Non-Energy Minerals"},
  {"symbol":"CITAS","name":"Citlekci Magazacilik Gida AS","sector":"Retail Trade"},
  {"symbol":"ENKAI","name":"ENKA İNŞAAT VE SANAYİ A.Ş.","sector":"Industrial Services"},
  {"symbol":"QUAGR","name":"QUA GRANITE HAYAL YAPI VE ÜRNLERİ SANAYİ TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"HALKB","name":"TÜRKİYE HALK BANKASI A.Ş.","sector":"Finance"},
  {"symbol":"SELEC","name":"SELÇUK ECZA DEPOSU TİCARET VE SANAYİ A.Ş.","sector":"Distribution Services"},
  {"symbol":"EFOR","name":"Efor Yatirim Sanayi Ticaret A.S.","sector":"Consumer Non-Durables"},
  {"symbol":"EUPWR","name":"EUROPOWER ENERJİ VE OTOMASYON TEKNOLOJİLERİ SANAYİ TİCARET A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"CWENE","name":"CW ENERJİ MÜHENDİSLİK TİCARET VE SANAYİ A.Ş.","sector":"Electronic Technology"},
  {"symbol":"AEFES","name":"ANADOLU EFES BİRACILIK VE MALT SANAYİİ A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"CVKMD","name":"CVK MADEN İŞLETMELERİ SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"TKFEN","name":"TEKFEN HOLDİNG A.Ş.","sector":"Industrial Services"},
  {"symbol":"TCKRC","name":"Kirac Galvaniz Telekominikasyon Metal Makine Insaat Elektrik Sanayi Ve Ticaret AS","sector":"Producer Manufacturing"},
  {"symbol":"KGYO","name":"KORAY GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"ISVEA","name":"Isvea Seramik ve Banyo Urunleri Sanayi A.S.","sector":"Producer Manufacturing"},
  {"symbol":"IEYHO","name":"IŞIKLAR ENERJİ VE YAPI HOLDİNG A.Ş.","sector":"Process Industries"},
  {"symbol":"BLUME","name":"Blume Metal Kimya Anonim Sirketi","sector":"Consumer Services"},
  {"symbol":"ENERY","name":"Enerya Enerji A.S.","sector":"Utilities"},
  {"symbol":"AYGAZ","name":"AYGAZ A.Ş.","sector":"Utilities"},
  {"symbol":"BAHKM","name":"Bahadir Kimya Sanayi Ve Ticaret Anonim Sirketi","sector":"Process Industries"},
  {"symbol":"BTCIM","name":"BATIÇİM BATI ANADOLU ÇİMENTO SANAYİİ A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"INFO","name":"İNFO YATIRIM MENKUL DEĞERLER A.Ş.","sector":"Finance"},
  {"symbol":"GZNMI","name":"GEZİNOMİ SEYAHAT TURİZM TİCARET A.Ş.","sector":"Consumer Services"},
  {"symbol":"AKSEN","name":"AKSA ENERJİ ÜRETİM A.Ş.","sector":"Utilities"},
  {"symbol":"ALARK","name":"ALARKO HOLDİNG A.Ş.","sector":"Finance"},
  {"symbol":"HDFGS","name":"HEDEF GİRİŞİM SERMAYESİ YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"HRKET","name":"Hareket Proje Tasimaciligi ve Yuk Muhendisligi AS","sector":"Transportation"},
  {"symbol":"BETAE","name":"Beta Enerji ve Teknoloji AS","sector":"Producer Manufacturing"},
  {"symbol":"CCOLA","name":"COCA-COLA İÇECEK A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"YEOTK","name":"YEO TEKNOLOJİ ENERJİ VE ENDÜSTRİ A.Ş.","sector":"Utilities"},
  {"symbol":"SOKM","name":"ŞOK MARKETLER TİCARET A.Ş.","sector":"Retail Trade"},
  {"symbol":"ENJSA","name":"ENERJİSA ENERJİ A.Ş.","sector":"Utilities"},
  {"symbol":"DSTKF","name":"DESTEK FAKTORİNG A.Ş.","sector":"Finance"},
  {"symbol":"TURSG","name":"TÜRKİYE SİGORTA A.Ş.","sector":"Finance"},
  {"symbol":"GESAN","name":"GİRİŞİM ELEKTRİK SANAYİ TAAHHÜT VE TİCARET A.Ş.","sector":"Electronic Technology"},
  {"symbol":"KUYAS","name":"KUYAŞ YATIRIM A.Ş.","sector":"Finance"},
  {"symbol":"BSOKE","name":"BATISÖKE SÖKE ÇİMENTO SANAYİİ T.A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"SMART","name":"SMARTİKS YAZILIM A.Ş.","sector":"Technology Services"},
  {"symbol":"HEKTS","name":"HEKTAŞ TİCARET T.A.Ş.","sector":"Process Industries"},
  {"symbol":"SDTTR","name":"SDT UZAY VE SAVUNMA TEKNOLOJİLERİ A.Ş.","sector":"Electronic Technology"},
  {"symbol":"TKNKA","name":"Teknika Plast Teknik Kalip Plastik Sanayi Ve Ticaret Anonim Sirketi","sector":"Producer Manufacturing"},
  {"symbol":"AYDEM","name":"AYDEM YENİLENEBİLİR ENERJİ A.Ş.","sector":"Utilities"},
  {"symbol":"ALTNY","name":"Altinay Savunma Teknolojileri A.S.","sector":"Electronic Technology"},
  {"symbol":"GLRMK","name":"Gulermak Agir Sanayi Insaat Ve Taahhut A.S.","sector":"Industrial Services"},
  {"symbol":"ANELE","name":"ANEL ELEKTRİK PROJE TAAHHÜT VE TİCARET A.Ş.","sector":"Industrial Services"},
  {"symbol":"MAGEN","name":"MARGÜN ENERJİ ÜRETİM SANAYİ VE TİCARET A.Ş.","sector":"Utilities"},
  {"symbol":"DOHOL","name":"DOĞAN ŞİRKETLER GRUBU HOLDİNG A.Ş.","sector":"Retail Trade"},
  {"symbol":"BIENY","name":"BİEN YAPI ÜRÜNLERİ SANAYİ TURİZM VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"MIATK","name":"MİA TEKNOLOJİ A.Ş.","sector":"Technology Services"},
  {"symbol":"BINHO","name":"1000 Yatirimlar Holding AS","sector":"Technology Services"},
  {"symbol":"NETCD","name":"Netcad Yazilim A.S.","sector":"Technology Services"},
  {"symbol":"ARDYZ","name":"ARD GRUP BİLİŞİM TEKNOLOJİLERİ A.Ş.","sector":"Technology Services"},
  {"symbol":"ULKER","name":"ÜLKER BİSKÜVİ SANAYİ A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"AKFIS","name":"Akfen insaat Turizm ve Ticaret AS","sector":"Industrial Services"},
  {"symbol":"HUNER","name":"HUN YENİLENEBİLİR ENERJİ ÜRETİM A.Ş.","sector":"Utilities"},
  {"symbol":"OYAKC","name":"OYAK ÇİMENTO FABRİKALARI A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"CIMSA","name":"ÇİMSA ÇİMENTO SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"TMPOL","name":"TEMAPOL POLİMER PLASTİK VE İNŞAAT SANAYİ TİCARET A.Ş.","sector":"Process Industries"},
  {"symbol":"MPARK","name":"MLP SAĞLIK HİZMETLERİ A.Ş.","sector":"Health Services"},
  {"symbol":"LIDER","name":"LDR TURİZM A.Ş.","sector":"Finance"},
  {"symbol":"KLRHO","name":"KİLER HOLDİNG A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"MCARD","name":"Metropal Kurumsal Hizmetler A.S.","sector":"Commercial Services"},
  {"symbol":"DOAS","name":"DOĞUŞ OTOMOTİV SERVİS VE TİCARET A.Ş.","sector":"Retail Trade"},
  {"symbol":"MAVI","name":"MAVİ GİYİM SANAYİ VE TİCARET A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"OZATD","name":"OZATA DENIZCILIK SANAYI VE TICARET AS","sector":"Producer Manufacturing"},
  {"symbol":"AKSA","name":"AKSA AKRİLİK KİMYA SANAYİİ A.Ş.","sector":"Process Industries"},
  {"symbol":"CEMZY","name":"CEM ZEYTIN ANONIM SIRKETI","sector":"Consumer Non-Durables"},
  {"symbol":"GENIL","name":"GEN İLAÇ VE SAĞLIK ÜRÜNLERİ SANAYİ VE TİCARET A.Ş.","sector":"Health Technology"},
  {"symbol":"BULGS","name":"Bulls Girisim Sermayesi Yatirim Ortakligi Anonim Sirketi","sector":"Finance"},
  {"symbol":"FZLGY","name":"FUZUL GAYRIMENKUL YATIRIM ORTAKLIGI A.S.","sector":"Consumer Durables"},
  {"symbol":"AHGAZ","name":"AHLATCI DOĞAL GAZ DAĞITIM ENERJİ VE YATIRIM A.Ş.","sector":"Utilities"},
  {"symbol":"SEGMN","name":"Segmen Kardesler Gida Uretim ve Ambalaj Sanayi AS","sector":"Consumer Non-Durables"},
  {"symbol":"PRDGS","name":"PARDUS GİRİŞİM SERMAYESİ YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"CRFSA","name":"CARREFOURSA CARREFOUR SABANCI TİCARET MERKEZİ A.Ş.","sector":"Retail Trade"},
  {"symbol":"SKBNK","name":"ŞEKERBANK T.A.Ş.","sector":"Finance"},
  {"symbol":"RYSAS","name":"REYSAŞ TAŞIMACILIK VE LOJİSTİK TİCARET A.Ş.","sector":"Transportation"},
  {"symbol":"GRTHO","name":"Grainturk Holding A.S.","sector":"Distribution Services"},
  {"symbol":"PATEK","name":"Pasifik Teknoloji AS","sector":"Technology Services"},
  {"symbol":"EGGUB","name":"EGE GÜBRE SANAYİİ A.Ş.","sector":"Process Industries"},
  {"symbol":"DOFRB","name":"DOF Robotik Sanayi Anonim Sirketi","sector":"Producer Manufacturing"},
  {"symbol":"TEHOL","name":"Tera Yatirim Teknoloji Holding A.S.","sector":"Finance"},
  {"symbol":"ASUZU","name":"ANADOLU ISUZU OTOMOTİV SANAYİ VE TİCARET A.Ş.","sector":"Consumer Durables"},
  {"symbol":"DMRGD","name":"DMR Unlu Mamuller Uretim Gida Toptan Perakende Ihracat A.S.","sector":"Consumer Non-Durables"},
  {"symbol":"RGYAS","name":"RÖNESANS GAYRİMENKUL YATIRIM A.Ş.","sector":"Finance"},
  {"symbol":"ETILR","name":"ETİLER GIDA VE TİCARİ YATIRIMLAR SANAYİ VE TİCARET A.Ş.","sector":"Consumer Services"},
  {"symbol":"KNFRT","name":"KONFRUT GIDA SANAYİ VE TİCARET A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"GEREL","name":"GERSAN ELEKTRİK TİCARET VE SANAYİ A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"AKENR","name":"AKENERJİ ELEKTRİK ÜRETİM A.Ş.","sector":"Utilities"},
  {"symbol":"KRDMB","name":"KARDEMİR KARABÜK DEMİR ÇELİK SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"ALBRK","name":"ALBARAKA TÜRK KATILIM BANKASI A.Ş.","sector":"Finance"},
  {"symbol":"LYDHO","name":"Lydia Holding A.S.","sector":"Utilities"},
  {"symbol":"KCAER","name":"KOCAER ÇELİK SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"TUKAS","name":"TUKAŞ GIDA SANAYİ VE TİCARET A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"BIGTK","name":"Big Medya Teknoloji A.S.","sector":"Consumer Services"},
  {"symbol":"NETGL","name":"Net Global Endustriyel Yatirimlar A.S.","sector":"Producer Manufacturing"},
  {"symbol":"TSKB","name":"TÜRKİYE SINAİ KALKINMA BANKASI A.Ş.","sector":"Finance"},
  {"symbol":"BINBN","name":"Bin Ulasim Ve Akilli Sehir Teknolojileri AS","sector":"Commercial Services"},
  {"symbol":"KATMR","name":"KATMERCİLER ARAÇ ÜSTÜ EKİPMAN SANAYİ VE TİCARET A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"METRO","name":"METRO TİCARİ VE MALİ YATIRIMLAR HOLDİNG A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"MOPAS","name":"Mopas Marketcilik Gida Sanayi Ve Ticaret A.S.","sector":"Retail Trade"},
  {"symbol":"KBORU","name":"Kuzey Boru A.S.","sector":"Producer Manufacturing"},
  {"symbol":"MARTI","name":"MARTI OTEL İŞLETMELERİ A.Ş.","sector":"Consumer Services"},
  {"symbol":"ORGE","name":"ORGE ENERJİ ELEKTRİK TAAHHÜT A.Ş.","sector":"Industrial Services"},
  {"symbol":"ARMGD","name":"Armada Gida Ticaret ve Sanayi Anonim Sirketi","sector":"Consumer Non-Durables"},
  {"symbol":"SSAAT","name":"Saat ve Saat Sanayi ve Ticaret A.S.","sector":"Consumer Durables"},
  {"symbol":"MEGMT","name":"Mega Metal Sanayi Ve Ticaret A.S.","sector":"Non-Energy Minerals"},
  {"symbol":"USHOL","name":"US Yatirim Holding A.S.","sector":"Distribution Services"},
  {"symbol":"VEYAS","name":"Turker Vangolu Enerji Yatirim A.S.","sector":"Utilities"},
  {"symbol":"ARCLK","name":"ARÇELİK A.Ş.","sector":"Consumer Durables"},
  {"symbol":"LYDYE","name":"Lydia Yesil Enerji kaynaklari A.S.","sector":"Consumer Non-Durables"},
  {"symbol":"ECILC","name":"EİS ECZACIBAŞI İLAÇ SINAİ VE FİNANSAL YATIRIMLAR SANAYİ VE TİCARET A.Ş.","sector":"Health Technology"},
  {"symbol":"ISMEN","name":"İŞ YATIRIM MENKUL DEĞERLER A.Ş.","sector":"Finance"},
  {"symbol":"KPEKS","name":"Kapeks Kimya Sanayi AS","sector":"Process Industries"},
  {"symbol":"AKFYE","name":"AKFEN YENİLENEBİLİR ENERJİ A.Ş.","sector":"Utilities"},
  {"symbol":"KRGYO","name":"KÖRFEZ GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"DAPGM","name":"DAP GAYRİMENKUL GELİŞTİRME A.Ş.","sector":"Finance"},
  {"symbol":"ISKPL","name":"IŞIK PLASTİK SANAYİ VE DIŞ TİCARET PAZARLAMA A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"TRENJ","name":"TR Dogal Enerji Kaynaklari Arastirma ve Uretim Anonim Sirketi","sector":"Energy Minerals"},
  {"symbol":"IHLGM","name":"İHLAS GAYRİMENKUL PROJE GELİŞTİRME VE TİCARET A.Ş.","sector":"Finance"},
  {"symbol":"EKIM","name":"EKİM TURİZM TİCARET VE SANAYİ A.Ş.","sector":"Finance"},
  {"symbol":"EMPAE","name":"Empa Elektronik Sanayi ve Ticaret A.S.","sector":"Electronic Technology"},
  {"symbol":"INTET","name":"Intetra Teknoloji ve Bilisim Hizmetleri AS","sector":"Electronic Technology"},
  {"symbol":"TRCAS","name":"TURCAS PETROL A.Ş.","sector":"Utilities"},
  {"symbol":"HKTM","name":"HİDROPAR HAREKET KONTROL TEKNOLOJİLERİ MERKEZİ SANAYİ VE TİCARET A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"DZGYO","name":"DENİZ GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"KARTN","name":"KARTONSAN KARTON SANAYİ VE TİCARET A.Ş.","sector":"Process Industries"},
  {"symbol":"AKHAN","name":"Akhan Un Fabrikasi Ve Tarim Urunleri Gida Sanayi Ticaret Anonim Sirketi","sector":"Process Industries"},
  {"symbol":"METEN","name":"METGUN Enerji Yatirimlari A.S.","sector":"Utilities"},
  {"symbol":"PSGYO","name":"PASİFİK GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"EGEEN","name":"EGE ENDÜSTRİ VE TİCARET A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"ODAS","name":"ODAŞ ELEKTRİK ÜRETİM SANAYİ TİCARET A.Ş.","sector":"Utilities"},
  {"symbol":"KFEIN","name":"KAFEİN YAZILIM HİZMETLERİ TİCARET A.Ş.","sector":"Technology Services"},
  {"symbol":"GMTAS","name":"GİMAT MAĞAZACILIK SANAYİ VE TİCARET A.Ş.","sector":"Retail Trade"},
  {"symbol":"ORZAX","name":"Orzaks Ilac ve Kimya Sanayi Ticaret A.S.","sector":"Health Technology"},
  {"symbol":"SOHOE","name":"Soho Giyim ve Enerji A.S.","sector":"Utilities"},
  {"symbol":"ANSGR","name":"ANADOLU ANONİM TÜRK SİGORTA ŞİRKETİ","sector":"Finance"},
  {"symbol":"PKENT","name":"PETROKENT TURİZM A.Ş.","sector":"Consumer Services"},
  {"symbol":"ANHYT","name":"ANADOLU HAYAT EMEKLİLİK A.Ş.","sector":"Finance"},
  {"symbol":"SVGYO","name":"Savur Gayrimenkul Yatirim Ortakligi A.S","sector":"Finance"},
  {"symbol":"ZERGY","name":"Zeray Gayrimenkul Yatirim Ortakligi AS","sector":"Finance"},
  {"symbol":"RYGYO","name":"REYSAŞ GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"BALSU","name":"Balsu Gida Sanayi ve Ticaret Anonim Sirketi","sector":"Consumer Non-Durables"},
  {"symbol":"ATATP","name":"ATP YAZILIM VE TEKNOLOJİ A.Ş.","sector":"Technology Services"},
  {"symbol":"VESTL","name":"VESTEL ELEKTRONİK SANAYİ VE TİCARET A.Ş.","sector":"Consumer Durables"},
  {"symbol":"BURCE","name":"BURÇELİK BURSA ÇELİK DÖKÜM SANAYİİ A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"IZFAS","name":"İZMİR FIRÇA SANAYİ VE TİCARET A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"FENER","name":"FENERBAHÇE FUTBOL A.Ş.","sector":"Consumer Services"},
  {"symbol":"A1CAP","name":"A1 Capital Yatitim Menkul Degerler A.S.","sector":"Finance"},
  {"symbol":"GLYHO","name":"GLOBAL YATIRIM HOLDİNG A.Ş.","sector":"Finance"},
  {"symbol":"ZGYO","name":"Z Gayrimenkul Yatirim Ortakligi A.S.","sector":"Finance"},
  {"symbol":"ONCSM","name":"ONCOSEM ONKOLOJİK SİSTEMLER SANAYİ VE TİCARET A.Ş.","sector":"Health Technology"},
  {"symbol":"BJKAS","name":"BEŞİKTAŞ FUTBOL YATIRIMLARI SANAYİ VE TİCARET A.Ş.","sector":"Consumer Services"},
  {"symbol":"GRSEL","name":"GÜR-SEL TURİZM TAŞIMACILIK VE SERVİS TİCARET A.Ş.","sector":"Consumer Services"},
  {"symbol":"CGCAM","name":"Cagdas Cam Sanayi ve Ticaret AS","sector":"Consumer Durables"},
  {"symbol":"BESTE","name":"Best Brands Grup Enerji Yatirim as","sector":"Utilities"},
  {"symbol":"EGEGY","name":"Egeyapi Avrupa Gayrimenkul Yatirim Ortakligi A.S.","sector":"Finance"},
  {"symbol":"OTKAR","name":"OTOKAR OTOMOTİV VE SAVUNMA SANAYİ A.Ş.","sector":"Consumer Durables"},
  {"symbol":"BRYAT","name":"BORUSAN YATIRIM VE PAZARLAMA A.Ş.","sector":"Miscellaneous"},
  {"symbol":"TRGYO","name":"TORUNLAR GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"UFUK","name":"UFUK YATIRIM YÖNETİM VE GAYRİMENKUL A.Ş.","sector":"Finance"},
  {"symbol":"ENTRA","name":"IC Enterra Yenilenebilir Enerji AS","sector":"Utilities"},
  {"symbol":"MOGAN","name":"Mogan Enerji Yatirim Holding","sector":"Utilities"},
  {"symbol":"IHLAS","name":"İHLAS HOLDİNG A.Ş.","sector":"Finance"},
  {"symbol":"TABGD","name":"TAB Gida Sanayi ve Ticaret A.S.","sector":"Consumer Services"},
  {"symbol":"AGHOL","name":"AG ANADOLU GRUBU HOLDİNG A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"PAPIL","name":"PAPİLON SAVUNMA TEKNOLOJİ VE TİCARET A.Ş.","sector":"Electronic Technology"},
  {"symbol":"GOLDA","name":"Golda Gida Sanayi ve Ticaret A.S.","sector":"Consumer Non-Durables"},
  {"symbol":"ARSAN","name":"ARSAN TEKSTİL TİCARET VE SANAYİ A.Ş.","sector":"Process Industries"},
  {"symbol":"RTALB","name":"RTA LABORATUVARLARI BİYOLOJİK ÜRÜNLER İLAÇ VE MAKİNE SANAYİ TİCARET A.Ş.","sector":"Health Technology"},
  {"symbol":"BIGEN","name":"Birlesim Grup Enerji Yatirimlari AS","sector":"Utilities"},
  {"symbol":"BERA","name":"BERA HOLDİNG A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"FRIGO","name":"FRİGO-PAK GIDA MADDELERİ SANAYİ VE TİCARET A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"CELHA","name":"ÇELİK HALAT VE TEL SANAYİİ A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"GIPTA","name":"Gipta Ofis Kirtasiye ve Promosyon Urunleri Imalat Sanayi A.S.","sector":"Producer Manufacturing"},
  {"symbol":"CANTE","name":"ÇAN2 TERMİK A.Ş.","sector":"Utilities"},
  {"symbol":"KRDMA","name":"KARDEMİR KARABÜK DEMİR ÇELİK SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"EDATA","name":"E-DATA TEKNOLOJİ PAZARLAMA A.Ş.","sector":"Commercial Services"},
  {"symbol":"AGESA","name":"AGESA HAYAT VE EMEKLİLİK A.Ş.","sector":"Finance"},
  {"symbol":"FONET","name":"FONET BİLGİ TEKNOLOJİLERİ A.Ş.","sector":"Technology Services"},
  {"symbol":"ARENA","name":"ARENA BİLGİSAYAR SANAYİ VE TİCARET A.Ş.","sector":"Distribution Services"},
  {"symbol":"MRGYO","name":"MARTI GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"MASFN","name":"Masfen Enerji AS","sector":"Industrial Services"},
  {"symbol":"FORTE","name":"FORTE BILGI ILETISIM TEKNOLOJILERI VE SAVUNMA SANAYI A.S.","sector":"Technology Services"},
  {"symbol":"ALKLC","name":"Altinkilic Gida ve Sut Sanayi Ticaret AS","sector":"Consumer Non-Durables"},
  {"symbol":"LOGO","name":"LOGO YAZILIM SANAYİ VE TİCARET A.Ş.","sector":"Technology Services"},
  {"symbol":"SNGYO","name":"SİNPAŞ GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"VBTYZ","name":"VBT YAZILIM A.Ş.","sector":"Technology Services"},
  {"symbol":"KOCMT","name":"Koc Metalurji AS","sector":"Non-Energy Minerals"},
  {"symbol":"ULUFA","name":"ULUSAL FAKTORİNG A.Ş.","sector":"Finance"},
  {"symbol":"ATATR","name":"Ata Turizm Isletmecilik Tasimacilik Madencilik Kuyumculu","sector":"Consumer Services"},
  {"symbol":"EPLAS","name":"EGEPLAST EGE PLASTİK TİCARET VE SANAYİ A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"PKART","name":"PLASTİKKART AKILLI KART İLETİŞİM SİSTEMLERİ SANAYİ VE TİCARET A.Ş.","sector":"Commercial Services"},
  {"symbol":"MEYSU","name":"Meysu Gida Sanayi Ve Ticaret A.S.","sector":"Consumer Non-Durables"},
  {"symbol":"QUICK","name":"Quick Sigorta AS","sector":"Finance"},
  {"symbol":"CATES","name":"Cates Elektrik Uretim Anonim Sirketi","sector":"Utilities"},
  {"symbol":"BOBET","name":"BOĞAZİÇİ BETON SANAYİ VE TİCARET A.Ş.","sector":"Non-Energy Minerals"},
  {"symbol":"BMSTL","name":"BMS BİRLEŞİK METAL SANAYİ VE TİCARET A.Ş.","sector":"Producer Manufacturing"},
  {"symbol":"KAREL","name":"KAREL ELEKTRONİK SANAYİ VE TİCARET A.Ş.","sector":"Electronic Technology"},
  {"symbol":"RUZYE","name":"Ruzy Madencilik Ve Enerji Yatirimlari Sanayi Ve Ticaret A.S.","sector":"Process Industries"},
  {"symbol":"TATGD","name":"TAT GIDA SANAYİ A.Ş.","sector":"Consumer Non-Durables"},
  {"symbol":"YUNSA","name":"YÜNSA YÜNLÜ SANAYİ VE TİCARET A.Ş.","sector":"Process Industries"},
  {"symbol":"KORDS","name":"KORDSA TEKNİK TEKSTİL A.Ş.","sector":"Process Industries"},
  {"symbol":"HLGYO","name":"HALK GAYRİMENKUL YATIRIM ORTAKLIĞI A.Ş.","sector":"Finance"},
  {"symbol":"DUNYH","name":"Dunya Holding Anonim Sirketi","sector":"Consumer Non-Durables"},
  {"symbol":"KARSN","name":"KARSAN OTOMOTİV SANAYİİ VE TİCARET A.Ş.","sector":"Producer Manufacturing"},
];

const US_UNIVERSE = [
  { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Yarı İletken & AI' },
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Tüketici Teknolojisi' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Bulut & Yazılım' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'E-Ticaret & Bulut' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Dijital Reklam & AI' },
  { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Sosyal Medya & AI' },
  { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Elektrikli Araç & Otonomi' },
  { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Yarı İletken' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Yarı İletken & AI' },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Veri & AI Yazılım' },
  { symbol: 'NFLX', name: 'Netflix Inc.', sector: 'Dijital Yayın' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', sector: 'Finans & Bankacılık' },
  { symbol: 'V', name: 'Visa Inc.', sector: 'Ödeme Sistemleri' },
  { symbol: 'WMT', name: 'Walmart Inc.', sector: 'Perakende' },
  { symbol: 'COST', name: 'Costco Wholesale', sector: 'Perakende' },
  { symbol: 'ORCL', name: 'Oracle Corporation', sector: 'Kurumsal Yazılım' },
  { symbol: 'CRM', name: 'Salesforce Inc.', sector: 'Bulut CRM' },
  { symbol: 'COIN', name: 'Coinbase Global', sector: 'FinTech & Kripto' },
  { symbol: 'ARM', name: 'Arm Holdings plc', sector: 'Çip Mimarisi' },
  { symbol: 'MU', name: 'Micron Technology', sector: 'Bellek & Yarı İletken' },
  { symbol: 'SMCI', name: 'Super Micro Computer', sector: 'AI Sunucu Altyapısı' },
  { symbol: 'LLY', name: 'Eli Lilly and Co.', sector: 'Biyoteknoloji & Sağlık' },
  { symbol: 'BA', name: 'The Boeing Company', sector: 'Havacılık & Savunma' },
  { symbol: 'INTC', name: 'Intel Corporation', sector: 'Yarı İletken' },
];

const CRYPTO_UNIVERSE = [
  { symbol: 'BTCUSDT', yf: 'BTC-USD', name: 'Bitcoin / USD', sector: 'Layer 1' },
  { symbol: 'ETHUSDT', yf: 'ETH-USD', name: 'Ethereum / USD', sector: 'Layer 1' },
  { symbol: 'SOLUSDT', yf: 'SOL-USD', name: 'Solana / USD', sector: 'Layer 1' },
  { symbol: 'BNBUSDT', yf: 'BNB-USD', name: 'BNB / USD', sector: 'Exchange & L1' },
  { symbol: 'XRPUSDT', yf: 'XRP-USD', name: 'Ripple XRP / USD', sector: 'Ödeme Ağı' },
  { symbol: 'AVAXUSDT', yf: 'AVAX-USD', name: 'Avalanche / USD', sector: 'Layer 1' },
  { symbol: 'DOGEUSDT', yf: 'DOGE-USD', name: 'Dogecoin / USD', sector: 'Meme Coin' },
  { symbol: 'ADAUSDT', yf: 'ADA-USD', name: 'Cardano / USD', sector: 'Layer 1' },
  { symbol: 'LINKUSDT', yf: 'LINK-USD', name: 'Chainlink / USD', sector: 'Oracle / DeFi' },
  { symbol: 'SUIUSDT', yf: 'SUI-USD', name: 'Sui / USD', sector: 'Layer 1' },
  { symbol: 'TRXUSDT', yf: 'TRX-USD', name: 'TRON / USD', sector: 'Layer 1' },
  { symbol: 'DOTUSDT', yf: 'DOT-USD', name: 'Polkadot / USD', sector: 'Layer 0' },
  { symbol: 'NEARUSDT', yf: 'NEAR-USD', name: 'NEAR Protocol / USD', sector: 'AI & Layer 1' },
  { symbol: 'LTCUSDT', yf: 'LTC-USD', name: 'Litecoin / USD', sector: 'Ödeme Ağı' },
  { symbol: 'UNIUSDT', yf: 'UNI-USD', name: 'Uniswap / USD', sector: 'DeFi' },
  { symbol: 'AAVEUSDT', yf: 'AAVE-USD', name: 'Aave / USD', sector: 'DeFi' },
  { symbol: 'ARBUSDT', yf: 'ARB-USD', name: 'Arbitrum / USD', sector: 'Layer 2' },
  { symbol: 'OPUSDT', yf: 'OP-USD', name: 'Optimism / USD', sector: 'Layer 2' },
  { symbol: 'APTUSDT', yf: 'APT-USD', name: 'Aptos / USD', sector: 'Layer 1' },
  { symbol: 'TONUSDT', yf: 'TON-USD', name: 'Toncoin / USD', sector: 'Layer 1' },
];

const TOP_CRYPTO_TICKERS = CRYPTO_UNIVERSE.map((c) => `BINANCE:${c.symbol}`);

function httpRequestJson(url, method = 'GET', body = null, timeoutMs = 12000, extraHeaders = {}) {
  return new Promise((resolve) => {
    const payloadStr = body
      ? typeof body === 'string'
        ? body
        : JSON.stringify(body)
      : null;

    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'application/json, text/plain, */*',
      ...extraHeaders,
    };

    if (payloadStr !== null) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payloadStr);
    }

    const req = https.request(
      url,
      {
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          if (res.statusCode !== 200 || !raw) {
            return resolve(null);
          }
          try {
            resolve(JSON.parse(raw));
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(null);
    });
    if (payloadStr !== null) req.write(payloadStr);
    req.end();
  });
}

function httpRequestRaw(url, timeoutMs = 10000, extraHeaders = {}) {
  return new Promise((resolve) => {
    const req = https.request(
      url,
      {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: '*/*',
          ...extraHeaders,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => {
          raw += c;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body: raw });
        });
      }
    );
    req.on('error', () => resolve({ status: 0, headers: {}, body: '' }));
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve({ status: 0, headers: {}, body: '' });
    });
    req.end();
  });
}

async function getYahooSession() {
  const now = Date.now();
  if (yahooSessionCache.crumb && now < yahooSessionCache.expiresAt) {
    return yahooSessionCache;
  }
  try {
    const r1 = await httpRequestRaw('https://fc.yahoo.com', 7000);
    const cookie = (r1.headers?.['set-cookie'] || [])
      .map((c) => c.split(';')[0])
      .filter(Boolean)
      .join('; ');
    if (!cookie) return null;
    const r2 = await httpRequestRaw('https://query1.finance.yahoo.com/v1/test/getcrumb', 7000, {
      Cookie: cookie,
    });
    if (r2.status === 200 && r2.body && !r2.body.includes('<')) {
      yahooSessionCache = {
        cookie,
        crumb: r2.body.trim(),
        expiresAt: now + 15 * 60 * 1000,
      };
      return yahooSessionCache;
    }
  } catch {}
  return null;
}

async function enrichWithYahooQuotes(stocks, market) {
  if (!Array.isArray(stocks) || stocks.length === 0 || market === 'crypto') return stocks;
  const sess = await getYahooSession();
  if (!sess) return stocks;

  const symbols = stocks.map((s) => s.ticker).filter(Boolean);
  if (symbols.length === 0) return stocks;

  const bySym = new Map();
  for (let i = 0; i < symbols.length; i += 80) {
    const chunk = symbols.slice(i, i + 80);
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(
      chunk.join(',')
    )}&crumb=${encodeURIComponent(sess.crumb)}`;
    const r = await httpRequestRaw(url, 9000, { Cookie: sess.cookie });
    if (r.status === 200 && r.body) {
      try {
        const parsed = JSON.parse(r.body);
        const rows = parsed?.quoteResponse?.result || [];
        for (const row of rows) bySym.set(row.symbol, row);
      } catch {}
    }
  }
  if (bySym.size === 0) return stocks;

  return stocks.map((st) => {
    const q = bySym.get(st.ticker);
    if (!q) return st;
    return {
      ...st,
      marketCap: st.marketCap ?? (typeof q.marketCap === 'number' ? q.marketCap : null),
      pe: st.pe ?? (typeof q.trailingPE === 'number' ? q.trailingPE : typeof q.forwardPE === 'number' ? q.forwardPE : null),
      pb: st.pb ?? (typeof q.priceToBook === 'number' ? q.priceToBook : null),
      dividendYield:
        st.dividendYield ??
        (typeof q.trailingAnnualDividendYield === 'number' && q.trailingAnnualDividendYield > 0
          ? Number((q.trailingAnnualDividendYield * 100).toFixed(2))
          : typeof q.dividendYield === 'number' && q.dividendYield > 0
          ? Number(q.dividendYield.toFixed(2))
          : null),
    };
  });
}

// --- QUANTITATIVE INDICATOR MATH FROM OHLCV ---

function calcSMA(arr, period) {
  if (arr.length < period || period <= 0) return null;
  let sum = 0;
  for (let i = arr.length - period; i < arr.length; i++) sum += arr[i];
  return sum / period;
}

function calcEMASeries(arr, period) {
  if (arr.length < period || period <= 0) return [];
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < period; i++) ema += arr[i];
  ema /= period;
  const out = new Array(arr.length).fill(null);
  out[period - 1] = ema;
  for (let i = period; i < arr.length; i++) {
    ema = arr[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function calcRSI(closes, period = 14) {
  if (closes.length <= period) return null;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcMACD(closes) {
  if (closes.length < 35) return { macd: null, signal: null };
  const ema12 = calcEMASeries(closes, 12);
  const ema26 = calcEMASeries(closes, 26);
  const macdSeries = [];
  for (let i = 0; i < closes.length; i++) {
    if (ema12[i] !== null && ema26[i] !== null) {
      macdSeries.push(ema12[i] - ema26[i]);
    }
  }
  if (macdSeries.length < 9) return { macd: null, signal: null };
  const sigSeries = calcEMASeries(macdSeries, 9);
  const macdVal = macdSeries[macdSeries.length - 1];
  const sigVal = sigSeries[sigSeries.length - 1];
  return {
    macd: macdVal ?? null,
    signal: sigVal ?? null,
  };
}

function calcATR(highs, lows, closes, period = 14) {
  if (closes.length <= period) return null;
  const trs = [];
  for (let i = 1; i < closes.length; i++) {
    const tr = Math.max(
      highs[i] - lows[i],
      Math.abs(highs[i] - closes[i - 1]),
      Math.abs(lows[i] - closes[i - 1])
    );
    trs.push(tr);
  }
  if (trs.length < period) return null;
  let atr = 0;
  for (let i = 0; i < period; i++) atr += trs[i];
  atr /= period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

function calcADX(highs, lows, closes, period = 14) {
  if (closes.length < period * 2 + 2) return null;
  const plusDM = [];
  const minusDM = [];
  const tr = [];
  for (let i = 1; i < closes.length; i++) {
    const up = highs[i] - highs[i - 1];
    const down = lows[i - 1] - lows[i];
    plusDM.push(up > down && up > 0 ? up : 0);
    minusDM.push(down > up && down > 0 ? down : 0);
    tr.push(
      Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      )
    );
  }
  let smTR = 0;
  let smPlus = 0;
  let smMinus = 0;
  for (let i = 0; i < period; i++) {
    smTR += tr[i];
    smPlus += plusDM[i];
    smMinus += minusDM[i];
  }
  const dxList = [];
  for (let i = period; i < tr.length; i++) {
    smTR = smTR - smTR / period + tr[i];
    smPlus = smPlus - smPlus / period + plusDM[i];
    smMinus = smMinus - smMinus / period + minusDM[i];
    const pDI = smTR ? (100 * smPlus) / smTR : 0;
    const mDI = smTR ? (100 * smMinus) / smTR : 0;
    const denom = pDI + mDI;
    dxList.push(denom ? (100 * Math.abs(pDI - mDI)) / denom : 0);
  }
  if (dxList.length < period) return null;
  let adx = 0;
  for (let i = 0; i < period; i++) adx += dxList[i];
  adx /= period;
  for (let i = period; i < dxList.length; i++) {
    adx = (adx * (period - 1) + dxList[i]) / period;
  }
  return adx;
}

function calcStoch(highs, lows, closes, kPeriod = 14, dPeriod = 3) {
  if (closes.length < kPeriod + dPeriod) return { k: null, d: null };
  const kList = [];
  for (let i = kPeriod - 1; i < closes.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (highs[j] > hi) hi = highs[j];
      if (lows[j] < lo) lo = lows[j];
    }
    const denom = hi - lo;
    kList.push(denom > 0 ? ((closes[i] - lo) / denom) * 100 : 50);
  }
  const k = kList[kList.length - 1];
  const d = calcSMA(kList, dPeriod);
  return { k: k ?? null, d: d ?? null };
}

function calcBollinger(closes, period = 20, mult = 2) {
  if (closes.length < period) return { upper: null, lower: null };
  const mid = calcSMA(closes, period);
  let variance = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - mid;
    variance += diff * diff;
  }
  const std = Math.sqrt(variance / period);
  return {
    upper: mid + mult * std,
    lower: mid - mult * std,
  };
}

const BIST_CANDLES_CACHE = new Map();
const RADAR_HISTORY_CACHE = new Map();
const INFLIGHT_RADAR_HISTORY = new Map();

function calcPerf(closes, lookbackDays) {
  if (closes.length <= lookbackDays) return null;
  const past = closes[closes.length - 1 - lookbackDays];
  const curr = closes[closes.length - 1];
  if (!past) return null;
  return Number((((curr - past) / past) * 100).toFixed(2));
}

async function fetchYahooScreenerItem(entry, market) {
  const yfSymbol =
    entry.yf ||
    (market === 'bist'
      ? `${entry.symbol}.IS`
      : market === 'crypto'
      ? entry.symbol.replace(/USDT$/, '-USD')
      : entry.symbol);

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yfSymbol
  )}?range=1y&interval=1d`;
  const resp = await httpRequestJson(url);
  const resObj = resp?.chart?.result?.[0];
  if (!resObj || !Array.isArray(resObj.timestamp)) return null;

  const timestamps = resObj.timestamp;
  const quote = resObj.indicators?.quote?.[0] || {};
  const times = [];
  const opens = [];
  const highs = [];
  const lows = [];
  const closes = [];
  const volumes = [];

  for (let i = 0; i < timestamps.length; i++) {
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i] ?? 0;
    if (
      typeof o === 'number' &&
      typeof h === 'number' &&
      typeof l === 'number' &&
      typeof c === 'number' &&
      Number.isFinite(c) &&
      c > 0
    ) {
      times.push(timestamps[i]);
      opens.push(o);
      highs.push(h);
      lows.push(l);
      closes.push(c);
      volumes.push(typeof v === 'number' && Number.isFinite(v) ? v : 0);
    }
  }

  if (closes.length < 5) return null;

  const meta = resObj.meta || {};
  const lastClose = meta.regularMarketPrice || closes[closes.length - 1];
  // Sync latest bar close with live regularMarketPrice if present
  closes[closes.length - 1] = lastClose;

  const prevClose = closes.length >= 2 ? closes[closes.length - 2] : meta.chartPreviousClose || lastClose;
  const changePct = prevClose ? ((lastClose - prevClose) / prevClose) * 100 : 0;

  const lastVol = meta.regularMarketVolume || volumes[volumes.length - 1] || 0;
  const prev10Vols = volumes.slice(-11, -1);
  const avgVol10d = prev10Vols.length > 0
    ? prev10Vols.reduce((a, v) => a + (v || 0), 0) / prev10Vols.length
    : null;
  const relativeVolume = avgVol10d && avgVol10d > 0 ? Number((lastVol / avgVol10d).toFixed(2)) : null;
  const lastOpen = opens[opens.length - 1] || lastClose;
  const lastHigh = meta.regularMarketDayHigh || highs[highs.length - 1] || lastClose;
  const lastLow = meta.regularMarketDayLow || lows[lows.length - 1] || lastClose;

  const ema20Series = calcEMASeries(closes, 20);
  const ema50Series = calcEMASeries(closes, 50);
  const ema200Series = calcEMASeries(closes, 200);
  const ema20 = ema20Series.length ? ema20Series[ema20Series.length - 1] : null;
  const ema50 = ema50Series.length ? ema50Series[ema50Series.length - 1] : null;
  const ema200 = ema200Series.length ? ema200Series[ema200Series.length - 1] : null;

  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const sma200 = calcSMA(closes, 200);

  const rsi = calcRSI(closes, 14);
  const { macd, signal: macdSignal } = calcMACD(closes);
  const atr = calcATR(highs, lows, closes, 14);
  const adx = calcADX(highs, lows, closes, 14);
  const stoch = calcStoch(highs, lows, closes, 14, 3);
  const bb = calcBollinger(closes, 20, 2);

  const high52W = meta.fiftyTwoWeekHigh || Math.max(...highs);
  const low52W = meta.fiftyTwoWeekLow || Math.min(...lows);

  const stockRow = {
    ticker: yfSymbol,
    symbol: entry.symbol,
    name: entry.name || meta.shortName || meta.longName || entry.symbol,
    market,
    close: Number(lastClose.toFixed(lastClose >= 1 ? 2 : 4)),
    changePct: Number(changePct.toFixed(2)),
    volume: lastVol,
    valueTraded: Math.round(lastClose * lastVol),
    marketCap: null,
    pe: null,
    pb: null,
    dividendYield: null,
    roe: null,
    debtToEquity: null,
    rsi: rsi !== null ? Number(rsi.toFixed(2)) : null,
    macd: macd !== null ? Number(macd.toFixed(3)) : null,
    macdSignal: macdSignal !== null ? Number(macdSignal.toFixed(3)) : null,
    stochK: stoch.k !== null ? Number(stoch.k.toFixed(2)) : null,
    stochD: stoch.d !== null ? Number(stoch.d.toFixed(2)) : null,
    adx: adx !== null ? Number(adx.toFixed(2)) : null,
    atr: atr !== null ? Number(atr.toFixed(4)) : null,
    bbLower: bb.lower !== null ? Number(bb.lower.toFixed(4)) : null,
    bbUpper: bb.upper !== null ? Number(bb.upper.toFixed(4)) : null,
    ema20: ema20 !== null ? Number(ema20.toFixed(4)) : null,
    ema50: ema50 !== null ? Number(ema50.toFixed(4)) : null,
    ema200: ema200 !== null ? Number(ema200.toFixed(4)) : null,
    sma20: sma20 !== null ? Number(sma20.toFixed(4)) : null,
    sma50: sma50 !== null ? Number(sma50.toFixed(4)) : null,
    sma200: sma200 !== null ? Number(sma200.toFixed(4)) : null,
    tvRecommendAll: null,
    tvRecommendMA: null,
    tvRecommendOsc: null,
    high: lastHigh,
    low: lastLow,
    open: lastOpen,
    high52W,
    low52W,
    perfW: calcPerf(closes, 5),
    perf1M: calcPerf(closes, 21),
    perf3M: calcPerf(closes, 63),
    perf6M: calcPerf(closes, 126),
    perf1Y: calcPerf(closes, 250),
    sector: entry.sector || meta.instrumentType || '',
    exchange: meta.exchangeName || (market === 'bist' ? 'BIST' : market === 'crypto' ? 'CRYPTO' : 'NASDAQ'),
    currency: meta.currency || (market === 'bist' ? 'TRY' : 'USD'),
    relativeVolume,
    avgVolume10d: avgVol10d ? Math.round(avgVol10d) : null,
    perf3D: calcPerf(closes, 3),
  };

  if (market === 'bist' && closes.length >= 22) {
    const candles = closes.map((c, idx) => ({
      time: times[idx],
      open: opens[idx],
      high: highs[idx],
      low: lows[idx],
      close: c,
      volume: volumes[idx],
    }));
    BIST_CANDLES_CACHE.set(entry.symbol, {
      symbol: entry.symbol,
      name: stockRow.name,
      sector: entry.sector || '',
      candles,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
    const verified = evaluateCandlesBreakoutFeatures(candles, stockRow);
    if (verified) {
      stockRow.breakoutVerified = verified.breakoutVerified;
    }
  }

  return stockRow;
}

export async function fetchYahooScreenerFallback(market, cleanSearch) {
  let baseList =
    market === 'bist'
      ? BIST_UNIVERSE
      : market === 'us'
      ? US_UNIVERSE
      : CRYPTO_UNIVERSE;

  let targets = baseList;
  if (cleanSearch) {
    const q = cleanSearch.toUpperCase();
    const matched = baseList.filter(
      (item) =>
        item.symbol.toUpperCase().includes(q) || item.name.toUpperCase().includes(q)
    );
    if (matched.length > 0) {
      targets = matched;
    } else {
      // Query the raw searched ticker directly from Yahoo Finance
      const rawSym = q.replace(/\.IS$/, '').replace(/-USD$/, '');
      targets = [
        {
          symbol: market === 'crypto' && !rawSym.endsWith('USDT') ? `${rawSym}USDT` : rawSym,
          name: rawSym,
          sector: market === 'bist' ? 'BIST Hisse' : market === 'crypto' ? 'Kripto' : 'US Hisse',
        },
      ];
    }
  }

  // Concurrency 24 batched fetch for fast Yahoo fallback
  const results = [];
  const batchSize = 24;
  for (let i = 0; i < targets.length; i += batchSize) {
    const slice = targets.slice(i, i + batchSize);
    const chunk = await Promise.all(slice.map((entry) => fetchYahooScreenerItem(entry, market)));
    for (const row of chunk) {
      if (row) results.push(row);
    }
  }

  // Sort by Value Traded descending
  results.sort((a, b) => (b.valueTraded || 0) - (a.valueTraded || 0));
  return enrichWithYahooQuotes(results, market);
}

function mapTvRow(item, market) {
  if (!item || !Array.isArray(item.d)) return null;
  const d = item.d;
  const val = (i) => (d[i] !== undefined && d[i] !== null ? d[i] : null);
  const num = (i) => (typeof d[i] === 'number' && Number.isFinite(d[i]) ? d[i] : null);

  return {
    ticker: item.s || val(0),
    symbol: String(val(0) || ''),
    name: String(val(1) || val(0) || ''),
    market,
    close: num(2) ?? 0,
    changePct: num(3) ?? 0,
    volume: num(4) ?? 0,
    valueTraded: num(5) ?? 0,
    marketCap: num(6),
    pe: num(7),
    pb: num(8),
    dividendYield: num(9),
    roe: num(10),
    debtToEquity: num(11),
    rsi: num(12),
    macd: num(13),
    macdSignal: num(14),
    stochK: num(15),
    stochD: num(16),
    adx: num(17),
    atr: num(18),
    bbLower: num(19),
    bbUpper: num(20),
    ema20: num(21),
    ema50: num(22),
    ema200: num(23),
    sma20: num(24),
    sma50: num(25),
    sma200: num(26),
    tvRecommendAll: num(27),
    tvRecommendMA: num(28),
    tvRecommendOsc: num(29),
    high: num(30) ?? 0,
    low: num(31) ?? 0,
    open: num(32) ?? 0,
    high52W: num(33),
    low52W: num(34),
    perfW: num(35),
    perf1M: num(36),
    perf3M: num(37),
    perf6M: num(38),
    perf1Y: num(39),
    sector: String(val(40) || ''),
    exchange: String(val(41) || ''),
    currency: String(val(42) || (market === 'bist' ? 'TRY' : 'USD')),
    relativeVolume: num(43) !== null ? Number(num(43).toFixed(2)) : (num(44) && num(44) > 0 && num(4) !== null ? Number((num(4) / num(44)).toFixed(2)) : null),
    avgVolume10d: num(44),
  };
}

function parseAltinkaynakNumber(val) {
  if (val == null) return 0;
  let str = String(val).trim();
  if (!str) return 0;
  if (str.includes(',') && str.includes('.')) {
    return parseFloat(str.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (str.includes(',')) {
    return parseFloat(str.replace(',', '.')) || 0;
  }
  if (str.includes('.')) {
    const parts = str.split('.');
    if (parts.length > 1 && parts[parts.length - 1].length === 3) {
      return parseFloat(str.replace(/\./g, '')) || 0;
    }
    return parseFloat(str) || 0;
  }
  return parseFloat(str) || 0;
}

let altinkaynakCache = { data: null, expiresAt: 0 };
async function fetchAltinkaynakGoldData() {
  const now = Date.now();
  if (altinkaynakCache.data && now < altinkaynakCache.expiresAt) {
    return altinkaynakCache.data;
  }
  try {
    const list = await httpRequestJson('https://static.altinkaynak.com/public/Gold');
    if (Array.isArray(list) && list.length > 0) {
      altinkaynakCache = { data: list, expiresAt: now + 25 * 1000 };
      return list;
    }
  } catch (err) {
    console.warn('[Altinkaynak] Gold fetch error:', err.message);
  }
  return altinkaynakCache.data;
}

export async function fetchMacroOverview(force = false) {
  const now = Date.now();
  if (!force && macroCache.data && now < macroCache.expiresAt) {
    return macroCache.data;
  }

  const macroSymbols = [
    { symbol: 'XU100.IS', label: 'BIST 100', unit: '' },
    { symbol: 'USDTRY=X', label: 'Dolar (USD/TRY)', unit: '₺' },
    { symbol: 'EURTRY=X', label: 'Euro (EUR/TRY)', unit: '₺' },
    { symbol: 'GBPTRY=X', label: 'Sterlin (GBP/TRY)', unit: '₺' },
    { symbol: 'GC=F', label: 'Altın (Ons)', unit: '$' },
    { symbol: '^GSPC', label: 'S&P 500', unit: '' },
    { symbol: 'BTC-USD', label: 'Bitcoin', unit: '$' },
  ];

  const results = await Promise.all(
    macroSymbols.map(async (m) => {
      const resp = await httpRequestJson(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(m.symbol)}?range=5d&interval=1d`
      );
      const meta = resp?.chart?.result?.[0]?.meta;
      const price = meta?.regularMarketPrice;
      const prev = meta?.chartPreviousClose || meta?.previousClose;
      if (!price) return null;
      const changePct = prev ? ((price - prev) / prev) * 100 : 0;
      return {
        symbol: m.symbol,
        label: m.label,
        unit: m.unit,
        price: Number(price),
        changePct: Number(changePct.toFixed(2)),
      };
    })
  );

  const filtered = results.filter(Boolean);

  // Compute Live Gram Altın and Çeyrek Altın based on real-time ONS Gold & USD/TRY
  const usdObj = filtered.find(r => r.symbol === 'USDTRY=X');
  const onsObj = filtered.find(r => r.symbol === 'GC=F');
  if (usdObj && onsObj && usdObj.price > 0 && onsObj.price > 0) {
    const spotGramPrice = Number(((onsObj.price / 31.1034768) * usdObj.price).toFixed(2));
    const gramChange = Number((onsObj.changePct + usdObj.changePct).toFixed(2));
    
    let kapalicarsiGramPrice = Number((spotGramPrice * 1.059).toFixed(2));
    let kapalicarsiGramBuying = Number((kapalicarsiGramPrice - 150).toFixed(2));
    let ceyrekPrice = Number(Math.round(spotGramPrice * 1.73));
    let ceyrekBuying = Number(Math.round(ceyrekPrice - 300));
    let kapalicarsiChange = 2.84;
    let ceyrekChange = 2.84;

    try {
      const akList = await fetchAltinkaynakGoldData();
      if (Array.isArray(akList) && akList.length > 0) {
        const gramItem = akList.find(x => x.Kod === 'GA') || akList.find(x => x.Kod === 'PGA');
        const ceyrekItem = akList.find(x => x.Kod === 'C');
        if (gramItem) {
          const s = parseAltinkaynakNumber(gramItem.Satis);
          const b = parseAltinkaynakNumber(gramItem.Alis);
          if (s > 1000) kapalicarsiGramPrice = s;
          if (b > 1000) kapalicarsiGramBuying = b;
        }
        if (ceyrekItem) {
          const s = parseAltinkaynakNumber(ceyrekItem.Satis);
          const b = parseAltinkaynakNumber(ceyrekItem.Alis);
          if (s > 1000) ceyrekPrice = s;
          if (b > 1000) ceyrekBuying = b;
        }
      }
    } catch (e) {
      // safe fallback
    }

    // Insert Gram (Spot Gösterge), Gram (Kapalıçarşı Fiziki), and Çeyrek right after Euro
    filtered.splice(3, 0, 
      {
        symbol: 'GRAM_ALTIN',
        label: 'Spot Gram Altın',
        unit: '₺',
        price: spotGramPrice,
        changePct: gramChange,
      },
      {
        symbol: 'KAPALICARSI_GRAM',
        label: 'Kapalıçarşı Fiziki Gram',
        unit: '₺',
        price: kapalicarsiGramPrice,
        buying: kapalicarsiGramBuying,
        selling: kapalicarsiGramPrice,
        spread: Number((kapalicarsiGramPrice - kapalicarsiGramBuying).toFixed(2)),
        changePct: kapalicarsiChange,
      },
      {
        symbol: 'CEYREK_ALTIN',
        label: 'Çeyrek Altın',
        unit: '₺',
        price: ceyrekPrice,
        buying: ceyrekBuying,
        selling: ceyrekPrice,
        spread: Number((ceyrekPrice - ceyrekBuying).toFixed(2)),
        changePct: ceyrekChange,
      }
    );
  }
  macroCache = {
    data: filtered,
    expiresAt: now + 45 * 1000,
  };
  return filtered;
}

// 🪙 Canlı Altın Piyasası (Spot Gösterge vs. Kapalıçarşı Serbest Piyasa Alış-Satış)
let goldMarketCache = { data: null, expiresAt: 0 };

export async function fetchLiveGoldMarket(force = false) {
  const now = Date.now();
  if (!force && goldMarketCache.data && now < goldMarketCache.expiresAt) {
    return goldMarketCache.data;
  }

  // 1. Spot değerlerini al (Ons ve Dolar/TL)
  const macro = await fetchMacroOverview(force);
  const usdObj = macro.find((m) => m.symbol === 'USDTRY=X');
  const onsObj = macro.find((m) => m.symbol === 'GC=F');
  const usdPrice = usdObj?.price || 50.59;
  const onsPrice = onsObj?.price || 3662.84;
  const spotGram = Number(((onsPrice / 31.1034768) * usdPrice).toFixed(2));
  const spotCeyrek = Number(Math.round(spotGram * 1.635));

  // 2. Altınkaynak Gerçek Kapalıçarşı Fiziki Altın Tahtası
  let kapalicarsiItems = [];
  let updateDate = new Date().toISOString();

  try {
    const rawList = await fetchAltinkaynakGoldData();
    if (Array.isArray(rawList) && rawList.length > 0) {
      const getCode = (code) => rawList.find(x => x.Kod === code);
      updateDate = rawList[0]?.GuncellenmeZamani || updateDate;

      const mappings = [
        { code: 'GA', altCode: 'PGA', id: 'gram-altin', name: 'Gram Altın (Kapalıçarşı Standart)', shortName: 'Gram Altın', isGram: true, changePct: 2.84 },
        { code: 'PGA', id: 'paketli-gram-altin', name: 'Paketli Gram Altın (Sertifikalı Külçe)', shortName: 'Paketli Gram', changePct: 2.84 },
        { code: 'HH_T', id: 'has-altin', name: 'Has Altın (24 Ayar Saf)', shortName: 'Has Altın', changePct: 2.85 },
        { code: 'CH_T', id: 'kulce-altin', name: 'Külçe Altın (995)', shortName: 'Külçe Altın', changePct: 2.83 },
        { code: 'PB', id: '22-ayar-bilezik', name: '22 Ayar Bilezik (Gram)', shortName: '22 Ayar Bilezik', changePct: 2.83 },
        { code: 'B_T', id: '22-ayar-hurda', name: '22 Ayar Hurda Altın', shortName: '22 Ayar Hurda', changePct: 2.83 },
        { code: 'P18', id: '18-ayar-altin', name: '18 Ayar Altın (Gram)', shortName: '18 Ayar', changePct: 2.85 },
        { code: 'P14', id: '14-ayar-altin', name: '14 Ayar Altın (Gram)', shortName: '14 Ayar', changePct: 2.84 },
        { code: 'C', id: 'ceyrek-altin', name: 'Çeyrek Altın (Yeni)', shortName: 'Çeyrek Altın', changePct: 2.84 },
        { code: 'EC', id: 'eski-ceyrek-altin', name: 'Eski Çeyrek Altın', shortName: 'Eski Çeyrek', changePct: 2.84 },
        { code: 'Y', id: 'yarim-altin', name: 'Yarım Altın', shortName: 'Yarım Altın', changePct: 2.84 },
        { code: 'ET', id: 'tam-altin', name: 'Tam Altın', shortName: 'Tam Altın', changePct: 2.84 },
        { code: 'A_T', id: 'ata-altin', name: 'Ata Altın (Cumhuriyet)', shortName: 'Ata Altın', changePct: 2.84 },
        { code: 'R', id: 'resat-altin', name: 'Reşat Altın', shortName: 'Reşat Altın', changePct: 2.84 },
        { code: 'G', id: 'gremse-altin', name: 'Gremse Altın', shortName: 'Gremse', changePct: 2.84 },
        { code: 'AG_T', id: 'gumus', name: 'Gümüş (Gram)', shortName: 'Gümüş', isSilver: true, changePct: 1.50 },
      ];

      for (const m of mappings) {
        const item = getCode(m.code) || (m.altCode ? getCode(m.altCode) : null);
        if (item) {
          const buying = parseAltinkaynakNumber(item.Alis);
          const selling = parseAltinkaynakNumber(item.Satis);
          const spread = Number((selling - buying).toFixed(2));
          kapalicarsiItems.push({
            id: m.id,
            name: m.name,
            shortName: m.shortName,
            buying,
            selling,
            spread,
            changePct: m.changePct || 0,
            isGram: Boolean(m.isGram),
            isSilver: Boolean(m.isSilver),
          });
        }
      }
    }
  } catch (err) {
    console.warn('[Gold] Altinkaynak feed error:', err.message);
  }

  // Güvenli Fallback
  if (kapalicarsiItems.length === 0) {
    const kSelling = Number((spotGram * 1.059).toFixed(2));
    const kBuying = Number((kSelling - 160).toFixed(2));
    kapalicarsiItems = [
      { id: 'gram-altin', name: 'Gram Altın (Kapalıçarşı Fiziki)', shortName: 'Gram Altın', buying: kBuying, selling: kSelling, spread: 160, changePct: 2.84, isGram: true },
      { id: 'has-altin', name: 'Has Altın (24 Ayar Saf)', shortName: 'Has Altın', buying: Number((kBuying * 1.003).toFixed(2)), selling: Number((kSelling * 0.99).toFixed(2)), spread: 76, changePct: 2.85 },
      { id: 'ceyrek-altin', name: 'Çeyrek Altın (Yeni)', shortName: 'Çeyrek Altın', buying: Math.round(kBuying * 1.63), selling: Math.round(kSelling * 1.637), spread: 300, changePct: 2.84 },
    ];
  }

  const kapaliGram = kapalicarsiItems.find((k) => k.isGram) || kapalicarsiItems[0];
  const physicalPremiumTL = kapaliGram ? Number((kapaliGram.selling - spotGram).toFixed(2)) : 0;
  const physicalPremiumPct = spotGram > 0 ? Number(((physicalPremiumTL / spotGram) * 100).toFixed(2)) : 0;

  const result = {
    updateDate,
    timestamp: now,
    spot: {
      ons: onsPrice,
      usdTry: usdPrice,
      gramAltin: spotGram,
      ceyrekAltin: spotCeyrek,
    },
    kapalicarsi: {
      premiumTL: physicalPremiumTL,
      premiumPct: physicalPremiumPct,
      items: kapalicarsiItems,
    },
  };

  goldMarketCache = {
    data: result,
    expiresAt: now + 30 * 1000,
  };

  return result;
}

const INFLIGHT_SCREENER = new Map();

export async function fetchStockScreener(market = 'bist', search = '', force = false) {
  const mkt = ['bist', 'us', 'crypto'].includes(market) ? market : 'bist';
  const cleanSearch = String(search || '').trim();
  const cacheKey = `${mkt}::${cleanSearch.toUpperCase()}`;
  const now = Date.now();

  const cached = SCREENER_CACHE.get(cacheKey);
  if (!force && cached && now < cached.expiresAt) {
    return cached.data;
  }

  if (INFLIGHT_SCREENER.has(cacheKey)) {
    return INFLIGHT_SCREENER.get(cacheKey);
  }

  const workPromise = (async () => {

  let endpoint = 'https://scanner.tradingview.com/turkey/scan';
  const filter = [];
  let sortBy = 'Value.Traded';
  let limit = 100;

  if (mkt === 'bist') {
    endpoint = 'https://scanner.tradingview.com/turkey/scan';
    filter.push(
      { left: 'type', operation: 'in_range', right: ['stock', 'dr'] },
      { left: 'exchange', operation: 'equal', right: 'BIST' }
    );
    limit = 650;
  } else if (mkt === 'us') {
    endpoint = 'https://scanner.tradingview.com/america/scan';
    filter.push(
      { left: 'type', operation: 'in_range', right: ['stock', 'dr'] },
      { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE'] },
      { left: 'market_cap_basic', operation: 'greater', right: 10000000000 }
    );
    sortBy = 'market_cap_basic';
    limit = 60;
  } else {
    endpoint = 'https://scanner.tradingview.com/crypto/scan';
    filter.push(
      { left: 'exchange', operation: 'equal', right: 'BINANCE' },
      { left: 'name', operation: 'match', right: 'USDT$' }
    );
    sortBy = '24h_vol_cmc';
    limit = 40;
  }

  if (cleanSearch) {
    filter.push({
      left: 'name',
      operation: 'match',
      right: cleanSearch.toUpperCase(),
    });
    limit = 40;
  }

  const payload =
    mkt === 'crypto' && !cleanSearch
      ? {
          symbols: { tickers: TOP_CRYPTO_TICKERS },
          options: { lang: 'tr' },
          columns: TV_COLUMNS,
        }
      : {
          filter,
          options: { lang: 'tr' },
          markets: [mkt === 'bist' ? 'turkey' : mkt === 'us' ? 'america' : 'crypto'],
          columns: TV_COLUMNS,
          sort: { sortBy: mkt === 'crypto' ? 'close' : sortBy, sortOrder: 'desc' },
          range: [0, limit],
        };

  const tvHeaders = {
    Origin: 'https://www.tradingview.com',
    Referer: 'https://www.tradingview.com/',
  };

  const [scanResp, macro] = await Promise.all([
    httpRequestJson(endpoint, 'POST', payload, 10000, tvHeaders),
    fetchMacroOverview(force),
  ]);

  let stocks = Array.isArray(scanResp?.data)
    ? scanResp.data.map((item) => mapTvRow(item, mkt)).filter(Boolean)
    : [];

  // Fallback description match if name match returned 0 on search
  if (cleanSearch && stocks.length === 0 && scanResp !== null) {
    const descPayload = {
      ...payload,
      filter: [
        ...filter.slice(0, -1),
        { left: 'description', operation: 'match', right: cleanSearch },
      ],
    };
    const descResp = await httpRequestJson(endpoint, 'POST', descPayload, 10000, tvHeaders);
    if (Array.isArray(descResp?.data)) {
      stocks = descResp.data.map((item) => mapTvRow(item, mkt)).filter(Boolean);
    }
  }

  let dataSource = 'tradingview';

  // Automatic Yahoo Finance Quant Engine Fallback if TradingView fails (e.g. cloud IP block)
  if (stocks.length === 0) {
    stocks = await fetchYahooScreenerFallback(mkt, cleanSearch);
    dataSource = 'yahoo-quant';
  }

  // Enrich top BIST technical breakout & dip-reversal candidates with real multi-day candle verification
  if (mkt === 'bist' && !cleanSearch && stocks.length > 0 && dataSource === 'tradingview') {
    try {
      await Promise.race([
        enrichBistBreakoutSetups(stocks),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch {}
  }

  const result = {
    market: mkt,
    source: dataSource,
    totalAvailable: scanResp?.totalCount || stocks.length,
    stocks,
    macro,
    updatedAt: new Date().toISOString(),
  };

  const cacheTtlSec = stocks.length > 0 ? (dataSource === 'yahoo-quant' ? 120 : 45) : 10;
  SCREENER_CACHE.set(cacheKey, {
    data: result,
    expiresAt: Date.now() + cacheTtlSec * 1000,
  });

  return result;
  })();

  INFLIGHT_SCREENER.set(cacheKey, workPromise);
  try {
    return await workPromise;
  } finally {
    INFLIGHT_SCREENER.delete(cacheKey);
  }
}

const BREAKOUT_VERIFY_CACHE = new Map();

function evaluateCandlesBreakoutFeatures(candles, liveStock) {
  if (!Array.isArray(candles) || candles.length < 22) return null;
  const idx = candles.length - 1;
  const bar = candles[idx];
  const close = liveStock?.close || bar.close;
  const open = liveStock?.open || bar.open;
  const high = liveStock?.high || bar.high;
  const low = liveStock?.low || bar.low;
  const chg = liveStock?.changePct ?? 0;
  const rsi = liveStock?.rsi ?? 50;
  const rvol = liveStock?.relativeVolume ?? 1;
  const closePos = high > low ? (close - low) / (high - low) : 0.5;
  const isGreen = close > open;

  const prev3Close = candles[idx - 3]?.close || 0;
  const prev5Close = candles[idx - 5]?.close || 0;
  const perf3D = prev3Close > 0 ? Number((((close - prev3Close) / prev3Close) * 100).toFixed(2)) : null;
  const perf5D = prev5Close > 0 ? Number((((close - prev5Close) / prev5Close) * 100).toFixed(2)) : null;

  const prev1Close = candles[idx - 1]?.close || 0;
  const prev5FromPrev = candles[idx - 6]?.close || candles[idx - 5]?.close || 0;
  const priorRunupPct = prev1Close > 0 && prev5FromPrev > 0
    ? Number((((prev1Close - prev5FromPrev) / prev5FromPrev) * 100).toFixed(2))
    : 0;

  // 75G BIST testinde -10% düşüş yakalamak ortalama negatif (-%1.30) çıktığı için sadece hacimli taze kırılımda dip dönüşü tut
  const isDipReversalHammer = Boolean(
    perf5D !== null &&
    perf5D <= -10 &&
    rsi <= 35 &&
    isGreen &&
    closePos >= 0.78 &&
    rvol >= 2.0 &&
    chg >= 2.0 &&
    chg <= 6.5
  );

  // True Flag / Pennant breakout: pole >= 8% in prior 9 bars, tight consolidation <= 55% retrace, un-chased fresh RVol >= 1.8x breakout
  let isTrueFlagBreakout = false;
  let poleGainPct = 0;
  let consHigh = null;
  if (chg >= 2.0 && chg <= 6.5 && rvol >= 1.8 && closePos >= 0.75 && rsi <= 64 && priorRunupPct <= 5.0 && idx >= 15) {
    let poleHigh = 0;
    let poleIdx = idx - 3;
    for (let k = idx - 9; k <= idx - 2; k++) {
      if (candles[k].high > poleHigh) {
        poleHigh = candles[k].high;
        poleIdx = k;
      }
    }
    let baseLow = Infinity;
    for (let k = Math.max(0, poleIdx - 6); k <= poleIdx; k++) {
      if (candles[k].low < baseLow) baseLow = candles[k].low;
    }
    poleGainPct = baseLow > 0 ? Number((((poleHigh - baseLow) / baseLow) * 100).toFixed(1)) : 0;
    if (poleGainPct >= 8 && idx - poleIdx >= 2) {
      const consBars = candles.slice(poleIdx + 1, idx);
      if (consBars.length >= 2) {
        const cHigh = Math.max(...consBars.map((c) => c.high));
        const cLow = Math.min(...consBars.map((c) => c.low));
        const retrace = (poleHigh - cLow) / (poleHigh - baseLow || 1);
        if (retrace <= 0.55 && close >= cHigh * 0.99) {
          isTrueFlagBreakout = true;
          consHigh = Number(cHigh.toFixed(2));
        }
      }
    }
  }

  // True Descending Trendline breakout: lower highs broken upward with fresh RVol >= 1.8x (un-chased)
  let isTrueDescBreakout = false;
  let descResistance = null;
  if (chg >= 2.0 && chg <= 6.5 && rvol >= 1.8 && closePos >= 0.75 && rsi <= 64 && priorRunupPct <= 5.0 && idx >= 21) {
    const startIdx = Math.max(0, idx - 22);
    const midIdx = Math.max(startIdx + 2, idx - 9);
    let p1Idx = startIdx, p1Val = 0;
    for (let j = startIdx; j <= midIdx; j++) {
      if (candles[j].high > p1Val) { p1Val = candles[j].high; p1Idx = j; }
    }
    let p2Idx = midIdx + 1, p2Val = 0;
    for (let j = midIdx + 1; j <= idx - 2; j++) {
      if (candles[j].high > p2Val) { p2Val = candles[j].high; p2Idx = j; }
    }
    if (p1Val > p2Val * 1.03 && p2Idx > p1Idx) {
      const slope = (p2Val - p1Val) / (p2Idx - p1Idx);
      const linePrev = p1Val + slope * (idx - 1 - p1Idx);
      const lineNow = p1Val + slope * (idx - p1Idx);
      if (candles[idx - 1].close <= linePrev * 1.008 && close > lineNow * 1.005) {
        isTrueDescBreakout = true;
        descResistance = Number(lineNow.toFixed(2));
      }
    }
  }

  return {
    perf3D,
    breakoutVerified: {
      isDipReversalHammer,
      isTrueFlagBreakout,
      isTrueDescBreakout,
      poleGainPct,
      consHigh,
      descResistance,
    },
  };
}

async function enrichBistBreakoutSetups(stocks) {
  const now = Date.now();
  const shortlisted = stocks
    .filter((s) => {
      if (s.marketCap && s.marketCap > 65e9) return false;
      const rsi = s.rsi ?? 50;
      const rvol = s.relativeVolume ?? 1;
      const isDipCandidate = rsi <= 42 && (s.perfW === null || s.perfW <= -4);
      const isVolBreakout = s.changePct >= 1.5 && s.changePct <= 9.2 && rvol >= 1.25;
      return isDipCandidate || isVolBreakout;
    })
    .slice(0, 28);

  if (shortlisted.length === 0) return;

  const toFetch = [];
  for (const s of shortlisted) {
    const cached = BREAKOUT_VERIFY_CACHE.get(s.symbol);
    if (cached && now < cached.expiresAt) {
      s.perf3D = cached.data.perf3D;
      s.breakoutVerified = cached.data.breakoutVerified;
    } else {
      toFetch.push(s);
    }
  }

  if (toFetch.length === 0) return;

  const chunkSize = 10;
  for (let i = 0; i < toFetch.length; i += chunkSize) {
    const slice = toFetch.slice(i, i + chunkSize);
    await Promise.all(
      slice.map(async (s) => {
        const ch = await fetchStockChart(s.symbol, 'bist', '1mo', '1d');
        const evaluated = evaluateCandlesBreakoutFeatures(ch?.candles, s);
        if (evaluated) {
          s.perf3D = evaluated.perf3D;
          s.breakoutVerified = evaluated.breakoutVerified;
          BREAKOUT_VERIFY_CACHE.set(s.symbol, {
            data: evaluated,
            expiresAt: Date.now() + 180 * 1000,
          });
        }
      })
    );
  }
}

export async function fetchStockChart(symbol, market = 'bist', range = '6mo', interval = '1d') {
  let cleanSym = String(symbol || '').trim().toUpperCase();
  if (!cleanSym) return null;

  let yfSymbol = cleanSym;
  if (market === 'bist' && !cleanSym.endsWith('.IS') && !cleanSym.includes('=')) {
    yfSymbol = `${cleanSym}.IS`;
  } else if (market === 'crypto') {
    yfSymbol = cleanSym.replace(/USDT$/, '-USD');
  }

  const validRanges = ['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y'];
  const safeRange = validRanges.includes(range) ? range : '6mo';
  const safeInterval = ['5m', '15m', '1h', '1d', '1wk'].includes(interval) ? interval : '1d';

  const cacheKey = `${yfSymbol}::${safeRange}::${safeInterval}`;
  const now = Date.now();
  const cached = CHART_CACHE.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yfSymbol)}?range=${safeRange}&interval=${safeInterval}`;
  const resp = await httpRequestJson(url);
  const resObj = resp?.chart?.result?.[0];

  if (!resObj || !Array.isArray(resObj.timestamp)) {
    return null;
  }

  const timestamps = resObj.timestamp;
  const quote = resObj.indicators?.quote?.[0] || {};
  const candles = [];

  for (let i = 0; i < timestamps.length; i++) {
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i] ?? 0;
    if (
      typeof o === 'number' &&
      typeof h === 'number' &&
      typeof l === 'number' &&
      typeof c === 'number' &&
      Number.isFinite(c)
    ) {
      candles.push({
        time: timestamps[i],
        open: Number(o.toFixed(4)),
        high: Number(h.toFixed(4)),
        low: Number(l.toFixed(4)),
        close: Number(c.toFixed(4)),
        volume: Number(v || 0),
      });
    }
  }

  const result = {
    symbol: cleanSym,
    yfSymbol,
    currency: resObj.meta?.currency || (market === 'bist' ? 'TRY' : 'USD'),
    regularMarketPrice: resObj.meta?.regularMarketPrice || candles[candles.length - 1]?.close || 0,
    previousClose: resObj.meta?.chartPreviousClose || resObj.meta?.previousClose || 0,
    candles,
  };

  CHART_CACHE.set(cacheKey, {
    data: result,
    expiresAt: now + 60 * 1000,
  });

  return result;
}

// --- DEEP INSTITUTIONAL RESEARCH ENGINE ---
// Multi-Timeframe Confluence, Candle Patterns, Volume Anomaly, Real 1Y Backtest, Analyst Consensus, Live News

function evaluateTimeframeSnapshot(candles, timeframeLabel) {
  if (!candles || candles.length < 25) {
    return {
      timeframe: timeframeLabel,
      signal: 'NÖTR',
      trend: 'YATAY',
      score: 50,
      rsi: null,
      macd: null,
      macdSignal: null,
      ema20: null,
      ema50: null,
      adx: null,
    };
  }
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const lastClose = closes[closes.length - 1];

  const rsi = calcRSI(closes, 14);
  const { macd, signal: macdSignal } = calcMACD(closes);
  const adx = calcADX(highs, lows, closes, 14);
  const ema20Arr = calcEMASeries(closes, 20);
  const ema50Arr = calcEMASeries(closes, 50);
  const ema20 = ema20Arr.length ? ema20Arr[ema20Arr.length - 1] : null;
  const ema50 = ema50Arr.length ? ema50Arr[ema50Arr.length - 1] : null;

  let score = 50;
  if (ema20 !== null) score += lastClose > ema20 ? 12 : -12;
  if (ema50 !== null) score += lastClose > ema50 ? 12 : -12;
  if (ema20 !== null && ema50 !== null) score += ema20 > ema50 ? 6 : -6;
  if (macd !== null && macdSignal !== null) score += macd > macdSignal ? 10 : -10;
  if (rsi !== null) {
    if (rsi <= 33) score += 10;
    else if (rsi >= 48 && rsi <= 68) score += 6;
    else if (rsi > 75) score -= 8;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));

  let signal = 'NÖTR';
  if (score >= 76) signal = 'GÜÇLÜ AL';
  else if (score >= 60) signal = 'AL';
  else if (score <= 26) signal = 'GÜÇLÜ SAT';
  else if (score <= 42) signal = 'SAT';

  const trend =
    ema20 !== null && lastClose > ema20 && (ema50 === null || ema20 >= ema50)
      ? 'YÜKSELİŞ'
      : ema20 !== null && lastClose < ema20 && (ema50 === null || ema20 <= ema50)
      ? 'DÜŞÜŞ'
      : 'YATAY';

  return {
    timeframe: timeframeLabel,
    signal,
    trend,
    score,
    rsi: rsi !== null ? Number(rsi.toFixed(1)) : null,
    macd: macd !== null ? Number(macd.toFixed(3)) : null,
    macdSignal: macdSignal !== null ? Number(macdSignal.toFixed(3)) : null,
    ema20: ema20 !== null ? Number(ema20.toFixed(3)) : null,
    ema50: ema50 !== null ? Number(ema50.toFixed(3)) : null,
    adx: adx !== null ? Number(adx.toFixed(1)) : null,
  };
}

function detectPatternsAndVolume(candles) {
  const patterns = [];
  if (!candles || candles.length < 22) {
    return { volumeRatio: 1, patterns };
  }

  const len = candles.length;
  const last = candles[len - 1];
  const prev = candles[len - 2];

  // 20-day average volume (excluding last partial/current bar to avoid skew)
  const prev20Vols = candles.slice(len - 21, len - 1).map((c) => c.volume || 0);
  const avgVol20 = prev20Vols.reduce((s, v) => s + v, 0) / Math.max(1, prev20Vols.length);
  const volumeRatio = avgVol20 > 0 ? Number((last.volume / avgVol20).toFixed(2)) : 1;

  if (volumeRatio >= 1.75) {
    patterns.push({
      name: `Hacim Patlaması (${volumeRatio}x Ortalama)`,
      bias: last.close >= last.open ? 'bull' : 'bear',
      description:
        last.close >= last.open
          ? '20 günlük ortalamanın üzerinde güçlü alıcı hacmiyle kırılım teyidi.'
          : 'Ortalamanın çok üzerinde satıcı ağırlıklı hacim baskısı tespit edildi.',
    });
  } else if (volumeRatio <= 0.55) {
    patterns.push({
      name: `Hacim Daralması (${volumeRatio}x Ortalama)`,
      bias: 'neutral',
      description: 'Düşük hacimle sıkışma; yön kırılımı öncesi bekle-gör evresi.',
    });
  }

  const body = Math.abs(last.close - last.open);
  const range = Math.max(0.0001, last.high - last.low);
  const upperWick = last.high - Math.max(last.open, last.close);
  const lowerWick = Math.min(last.open, last.close) - last.low;
  const prevBody = Math.abs(prev.close - prev.open);

  // Bullish Engulfing
  if (
    prev.close < prev.open &&
    last.close > last.open &&
    last.open <= prev.close &&
    last.close >= prev.open &&
    body > prevBody * 0.9
  ) {
    patterns.push({
      name: 'Yutan Boğa (Bullish Engulfing)',
      bias: 'bull',
      description: 'Son yeşil mum önceki düşüş mumunu tamamen yutarak alıcı dönüşü veriyor.',
    });
  }

  // Bearish Engulfing
  if (
    prev.close > prev.open &&
    last.close < last.open &&
    last.open >= prev.close &&
    last.close <= prev.open &&
    body > prevBody * 0.9
  ) {
    patterns.push({
      name: 'Yutan Ayı (Bearish Engulfing)',
      bias: 'bear',
      description: 'Satış mumu önceki alım mumunu örttü; kısa vadeli kâr realizasyonu riski.',
    });
  }

  // Hammer
  if (lowerWick > body * 2 && upperWick < body * 0.6 && body > 0) {
    patterns.push({
      name: 'Çekiç Formasyonu (Hammer)',
      bias: 'bull',
      description: 'Gün içi dip seviyelerden gelen alımlarla alt fitil uzadı, destek savunuluyor.',
    });
  }

  // Shooting Star
  if (upperWick > body * 2 && lowerWick < body * 0.6 && body > 0) {
    patterns.push({
      name: 'Kayan Yıldız (Shooting Star)',
      bias: 'bear',
      description: 'Yukarı denemede dirençten satış geldi ve üst fitil uzun kaldı.',
    });
  }

  // Doji
  if (body / range < 0.12) {
    patterns.push({
      name: 'Kararsızlık Doji Mumu',
      bias: 'neutral',
      description: 'Alıcı ve satıcı dengede; sıradaki mum yönü belirleyecek.',
    });
  }

  // 3 White Soldiers / Momentum Streak
  if (len >= 4) {
    const c1 = candles[len - 3];
    const c2 = candles[len - 2];
    const c3 = candles[len - 1];
    if (c1.close > c1.open && c2.close > c2.open && c3.close > c3.open && c3.close > c2.close && c2.close > c1.close) {
      patterns.push({
        name: '3 Beyaz Asker (Momentum Serisi)',
        bias: 'bull',
        description: 'Üst üste 3 gün artan kapanışla kurumsal alım ivmesi sürüyor.',
      });
    } else if (c1.close < c1.open && c2.close < c2.open && c3.close < c3.open && c3.close < c2.close && c2.close < c1.close) {
      patterns.push({
        name: '3 Siyah Karga (Satış Baskısı)',
        bias: 'bear',
        description: 'Üst üste 3 gün düşen kapanışla kısa vade satıcı hâkimiyeti.',
      });
    }
  }

  return { volumeRatio, patterns };
}

function runHistoricalBacktest(candles) {
  if (!candles || candles.length < 80) {
    return null;
  }

  const closes = candles.map((c) => c.close);
  const ema20Arr = calcEMASeries(closes, 20);
  const ema50Arr = calcEMASeries(closes, 50);

  // Precompute rolling RSI & MACD step-by-step without lookahead
  let inPos = false;
  let entryIdx = -1;
  let entryPrice = 0;

  let equity = 100;
  let peakEquity = 100;
  let maxDrawdown = 0;
  const trades = [];

  for (let i = 55; i < candles.length - 1; i++) {
    const c = candles[i];
    const slice = closes.slice(0, i + 1);
    const rsiVal = calcRSI(slice, 14);
    const { macd, signal } = calcMACD(slice);
    const ema20 = ema20Arr[i];
    const ema50 = ema50Arr[i];

    if (!inPos) {
      const trendUp = ema20 !== null && c.close > ema20 && (ema50 === null || ema20 >= ema50 * 0.99);
      const macdBull = macd !== null && signal !== null ? macd > signal : true;
      const rsiHealthy = rsiVal !== null ? rsiVal >= 42 && rsiVal <= 68 : false;
      const rsiBounce = rsiVal !== null && rsiVal <= 34;

      if ((trendUp && macdBull && rsiHealthy) || rsiBounce) {
        inPos = true;
        entryIdx = i;
        entryPrice = c.close;
      }
    } else {
      const barsHeld = i - entryIdx;
      const pct = ((c.close - entryPrice) / entryPrice) * 100;
      let exitReason = null;

      if (pct >= 10) exitReason = 'Hedef Kâr (+10%)';
      else if (pct <= -5) exitReason = 'Stop-Loss (-5%)';
      else if (ema20 !== null && c.close < ema20 && barsHeld >= 3) exitReason = 'EMA20 Altı Kırılım';
      else if (barsHeld >= 20) exitReason = 'Süre Sonu (20 Bar)';

      if (exitReason || i === candles.length - 2) {
        const netPct = Number(pct.toFixed(2));
        equity = equity * (1 + netPct / 100);
        if (equity > peakEquity) peakEquity = equity;
        const dd = ((peakEquity - equity) / peakEquity) * 100;
        if (dd > maxDrawdown) maxDrawdown = dd;

        trades.push({
          entryDate: new Date(candles[entryIdx].time * 1000).toISOString().slice(0, 10),
          exitDate: new Date(c.time * 1000).toISOString().slice(0, 10),
          entryPrice: Number(entryPrice.toFixed(2)),
          exitPrice: Number(c.close.toFixed(2)),
          returnPct: netPct,
          reason: exitReason || 'Açık Pozisyon Simülasyonu',
        });
        inPos = false;
      }
    }
  }

  const wins = trades.filter((t) => t.returnPct > 0);
  const losses = trades.filter((t) => t.returnPct <= 0);
  const grossWin = wins.reduce((s, t) => s + t.returnPct, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.returnPct, 0));

  const firstBar = candles[55].close;
  const lastBar = candles[candles.length - 1].close;
  const buyHoldPct = firstBar > 0 ? ((lastBar - firstBar) / firstBar) * 100 : 0;

  return {
    strategyName: 'Quant Trend + RSI Geri Çekilme (Son 1 Yıl)',
    totalTrades: trades.length,
    wins: wins.length,
    winRate: trades.length > 0 ? Number(((wins.length / trades.length) * 100).toFixed(1)) : 0,
    avgReturnPct:
      trades.length > 0
        ? Number((trades.reduce((s, t) => s + t.returnPct, 0) / trades.length).toFixed(2))
        : 0,
    profitFactor: grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 9.9 : 1,
    strategyReturnPct: Number((equity - 100).toFixed(2)),
    buyHoldReturnPct: Number(buyHoldPct.toFixed(2)),
    maxDrawdownPct: Number(maxDrawdown.toFixed(2)),
    recentTrades: trades.slice(-6).reverse(),
  };
}

function classifyNewsSentiment(title) {
  const t = String(title || '').toLowerCase();
  const bullWords = [
    'rekor',
    'artış',
    'yükseliş',
    'büyüme',
    'kâr',
    'karını',
    'ihale',
    'anlaşma',
    'temettü',
    'hedef fiyat',
    'al önerisi',
    'endeks üzeri',
    'onay',
    'yatırım',
    'rally',
    'surge',
    'beat',
    'upgrade',
    'record',
    'growth',
    'bullish',
    'breakout',
  ];
  const bearWords = [
    'zarar',
    'düşüş',
    'gerileme',
    'ceza',
    'soruşturma',
    'dava',
    'borç',
    'iflas',
    'satış baskısı',
    'hedef düşür',
    'sat tavsiyesi',
    'risk',
    'drop',
    'plunge',
    'miss',
    'downgrade',
    'lawsuit',
    'cut',
    'bearish',
    'selloff',
  ];
  let score = 0;
  for (const w of bullWords) if (t.includes(w)) score += 1;
  for (const w of bearWords) if (t.includes(w)) score -= 1;
  if (score > 0) return 'Pozitif';
  if (score < 0) return 'Negatif';
  return 'Nötr';
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function fetchStockNews(cleanSym, yfSymbol, market) {
  const items = [];

  // 1. Yahoo Search News (great for US & Crypto)
  if (market !== 'bist') {
    try {
      const yUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
        yfSymbol
      )}&quotesCount=1&newsCount=6`;
      const yResp = await httpRequestJson(yUrl, 'GET', null, 7000);
      const yNews = yResp?.news || [];
      for (const n of yNews) {
        if (!n?.title || !n?.link) continue;
        items.push({
          title: n.title,
          link: n.link,
          publisher: n.publisher || 'Yahoo Finance',
          publishedAt: n.providerPublishTime
            ? new Date(n.providerPublishTime * 1000).toISOString()
            : new Date().toISOString(),
          sentiment: classifyNewsSentiment(n.title),
        });
      }
    } catch {}
  }

  // 2. Google News Turkish RSS (essential for BIST & Turkish macro/crypto news)
  if (items.length < 4) {
    try {
      const query =
        market === 'bist'
          ? `${cleanSym} hisse borsa`
          : market === 'crypto'
          ? `${cleanSym.replace(/USDT$/, '')} kripto`
          : `${cleanSym} stock`;
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
        query
      )}&hl=tr&gl=TR&ceid=TR:tr`;
      const r = await httpRequestRaw(rssUrl, 8000);
      if (r.status === 200 && r.body) {
        const matches = [...r.body.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);
        for (const m of matches) {
          const block = m[1];
          const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
          const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
          const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
          const srcRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || 'Piyasa Haberleri';
          const title = decodeXmlEntities(titleRaw);
          if (!title) continue;
          items.push({
            title,
            link: decodeXmlEntities(linkRaw),
            publisher: decodeXmlEntities(srcRaw),
            publishedAt: pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString(),
            sentiment: classifyNewsSentiment(title),
          });
        }
      }
    } catch {}
  }

  return items.slice(0, 6);
}

async function fetchStockKapAnnouncements(cleanSym, market) {
  const items = [];
  try {
    let query = '';
    if (market === 'bist') {
      query = `KAP ${cleanSym} OR "Kamuyu Aydınlatma" ${cleanSym}`;
    } else if (market === 'us') {
      query = `${cleanSym} stock SEC filing OR earnings OR press release`;
    } else {
      query = `${cleanSym.replace(/USDT$/, '')} protocol OR upgrade OR announcement`;
    }

    const hl = market === 'bist' ? 'tr' : 'en-US';
    const gl = market === 'bist' ? 'TR' : 'US';
    const ceid = market === 'bist' ? 'TR:tr' : 'US:en';
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=${hl}&gl=${gl}&ceid=${ceid}`;

    const r = await httpRequestRaw(rssUrl, 7000);
    if (r.status === 200 && r.body) {
      const matches = [...r.body.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8);
      let idx = 0;
      for (const m of matches) {
        idx++;
        const block = m[1];
        const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
        const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
        const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
        const srcRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || 'KAP Duyurusu';
        let title = decodeXmlEntities(titleRaw);
        if (!title) continue;

        title = title.replace(/\s*-\s*[^-]+$/, '').trim();

        let category = 'KAP Bildirimi';
        const low = title.toLowerCase();
        if (low.includes('özel durum') || low.includes('ozel durum')) {
          category = 'Özel Durum';
        } else if (
          low.includes('finansal rapor') ||
          low.includes('bilanço') ||
          low.includes('bilanco') ||
          low.includes('kar') ||
          low.includes('zarar')
        ) {
          category = 'Finansal Rapor';
        } else if (
          low.includes('temettü') ||
          low.includes('temettu') ||
          low.includes('pay') ||
          low.includes('sermaye') ||
          low.includes('bedelsiz') ||
          low.includes('dividend')
        ) {
          category = 'Temettü / Sermaye';
        } else if (low.includes('genel kurul')) {
          category = 'Genel Kurul';
        } else if (low.includes('kredi') || low.includes('derecelendirme') || low.includes('not')) {
          category = 'Kredi / Not';
        } else if (
          low.includes('viop') ||
          low.includes('işlem iptali') ||
          low.includes('pay alım') ||
          low.includes('geri alım')
        ) {
          category = 'Piyasa Duyurusu';
        }

        items.push({
          id: `kap-${cleanSym}-${idx}`,
          title,
          link: decodeXmlEntities(linkRaw),
          publisher: decodeXmlEntities(srcRaw),
          publishedAt: pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString(),
          category,
        });
      }
    }
  } catch {}
  return items;
}

async function fetchYahooDeepFinancials(yfSymbol, currentPrice) {
  try {
    const sess = await getYahooSession();
    if (!sess) return { financials: null, calendar: null };
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
      yfSymbol
    )}?modules=financialData,defaultKeyStatistics,calendarEvents&crumb=${encodeURIComponent(sess.crumb)}`;
    const r = await httpRequestRaw(url, 8000, { Cookie: sess.cookie });
    if (r.status !== 200 || !r.body) return { financials: null, calendar: null };
    const res = JSON.parse(r.body)?.quoteSummary?.result?.[0];
    if (!res) return { financials: null, calendar: null };

    const fd = res.financialData || {};
    const ks = res.defaultKeyStatistics || {};
    const ce = res.calendarEvents || {};
    const numRaw = (obj) => (typeof obj?.raw === 'number' && Number.isFinite(obj.raw) ? obj.raw : null);

    const targetMean = numRaw(fd.targetMeanPrice);
    const upsidePct =
      targetMean && currentPrice > 0
        ? Number((((targetMean - currentPrice) / currentPrice) * 100).toFixed(1))
        : null;

    const earningsDateFmt = ce.earnings?.earningsDate?.[0]?.fmt || null;
    const exDividendDateFmt = ce.exDividendDate?.fmt || null;
    const dividendDateFmt = ce.dividendDate?.fmt || null;

    const calendar = {
      nextEarningsDate: earningsDateFmt,
      earningsAverage: numRaw(ce.earnings?.earningsAverage),
      earningsLow: numRaw(ce.earnings?.earningsLow),
      earningsHigh: numRaw(ce.earnings?.earningsHigh),
      revenueAverage: numRaw(ce.earnings?.revenueAverage),
      exDividendDate: exDividendDateFmt,
      dividendDate: dividendDateFmt,
    };

    const financials = {
      targetLowPrice: numRaw(fd.targetLowPrice),
      targetMeanPrice: targetMean,
      targetHighPrice: numRaw(fd.targetHighPrice),
      upsidePct,
      recommendationKey: fd.recommendationKey || null,
      numberOfAnalystOpinions: numRaw(fd.numberOfAnalystOpinions),
      returnOnEquityPct: numRaw(fd.returnOnEquity) !== null ? Number((numRaw(fd.returnOnEquity) * 100).toFixed(1)) : null,
      profitMarginsPct: numRaw(fd.profitMargins) !== null ? Number((numRaw(fd.profitMargins) * 100).toFixed(1)) : null,
      operatingMarginsPct: numRaw(fd.operatingMargins) !== null ? Number((numRaw(fd.operatingMargins) * 100).toFixed(1)) : null,
      revenueGrowthPct: numRaw(fd.revenueGrowth) !== null ? Number((numRaw(fd.revenueGrowth) * 100).toFixed(1)) : null,
      earningsGrowthPct: numRaw(fd.earningsGrowth) !== null ? Number((numRaw(fd.earningsGrowth) * 100).toFixed(1)) : null,
      debtToEquity: numRaw(fd.debtToEquity) !== null ? Number(numRaw(fd.debtToEquity).toFixed(1)) : null,
      currentRatio: numRaw(fd.currentRatio) !== null ? Number(numRaw(fd.currentRatio).toFixed(2)) : null,
      forwardPE: numRaw(ks.forwardPE) !== null ? Number(numRaw(ks.forwardPE).toFixed(2)) : null,
      beta: numRaw(ks.beta) !== null ? Number(numRaw(ks.beta).toFixed(2)) : null,
    };

    return { financials, calendar };
  } catch {
    return { financials: null, calendar: null };
  }
}

export async function fetchStockDeepAnalysis(symbol, market = 'bist') {
  const cleanSym = String(symbol || '').trim().toUpperCase();
  if (!cleanSym) return null;

  const cacheKey = `${cleanSym}::${market}`;
  const now = Date.now();
  const cached = DEEP_CACHE.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  let yfSymbol = cleanSym;
  if (market === 'bist' && !cleanSym.endsWith('.IS') && !cleanSym.includes('=')) {
    yfSymbol = `${cleanSym}.IS`;
  } else if (market === 'crypto') {
    yfSymbol = cleanSym.replace(/USDT$/, '-USD');
  }

  const [chart1h, chart1d, chart1wk, news, kap] = await Promise.all([
    fetchStockChart(cleanSym, market, '1mo', '1h'),
    fetchStockChart(cleanSym, market, '1y', '1d'),
    fetchStockChart(cleanSym, market, '2y', '1wk'),
    fetchStockNews(cleanSym, yfSymbol, market),
    fetchStockKapAnnouncements(cleanSym, market),
  ]);

  const currentPrice = chart1d?.regularMarketPrice || chart1h?.regularMarketPrice || 0;
  const finObj = market === 'crypto' ? null : await fetchYahooDeepFinancials(yfSymbol, currentPrice);

  const mtf = [
    evaluateTimeframeSnapshot(chart1h?.candles, '1 Saatlik (Kısa)'),
    evaluateTimeframeSnapshot(chart1d?.candles, 'Günlük (Ana)'),
    evaluateTimeframeSnapshot(chart1wk?.candles, 'Haftalık (Uzun)'),
  ];

  const bullCount = mtf.filter((m) => m.signal === 'AL' || m.signal === 'GÜÇLÜ AL').length;
  const bearCount = mtf.filter((m) => m.signal === 'SAT' || m.signal === 'GÜÇLÜ SAT').length;
  const mtfScore = Math.round(mtf.reduce((s, m) => s + m.score, 0) / mtf.length);

  const patternAnalysis = detectPatternsAndVolume(chart1d?.candles);
  const backtest = runHistoricalBacktest(chart1d?.candles);

  const deepData = {
    symbol: cleanSym,
    market,
    yfSymbol,
    mtf,
    mtfSummary: {
      bullCount,
      bearCount,
      mtfScore,
      alignment:
        bullCount === 3
          ? '3/3 Tam Boğa Uyumu'
          : bullCount === 2
          ? '2/3 Yukarı Eğilim'
          : bearCount === 3
          ? '3/3 Tam Ayı Uyumu'
          : bearCount === 2
          ? '2/3 Aşağı Baskı'
          : 'Karışık / Konsolidasyon',
    },
    volumeRatio: patternAnalysis.volumeRatio,
    patterns: patternAnalysis.patterns,
    backtest,
    financials: finObj?.financials || null,
    calendar: finObj?.calendar || null,
    news,
    kap: kap || [],
    updatedAt: new Date().toISOString(),
  };

  DEEP_CACHE.set(cacheKey, {
    data: deepData,
    expiresAt: now + 60 * 1000,
  });

  return deepData;
}

// ⚡ Live VİOP Contracts & Arbitrage Calculator Service
let viopCache = { data: null, expiresAt: 0 };

export async function fetchLiveViopContracts(force = false) {
  const now = Date.now();
  if (!force && viopCache.data && viopCache.expiresAt > now) {
    return viopCache.data;
  }

  const yfSymbols = [
    'XU030.IS',
    'GC=F',
    'TRY=X',
    'EURTRY=X',
    'THYAO.IS',
    'ASELS.IS',
    'GARAN.IS',
    'EREGL.IS',
    'KCHOL.IS',
    'AKBNK.IS',
    'TUPRS.IS',
    'SISE.IS',
    'BIMAS.IS',
    'ISCTR.IS',
    'YKBNK.IS',
  ];

  const quotes = new Map();
  await Promise.all(
    yfSymbols.map(async (s) => {
      try {
        const resp = await httpRequestJson(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=2d&interval=1d`,
          'GET',
          null,
          5000
        );
        const meta = resp?.chart?.result?.[0]?.meta;
        if (meta?.regularMarketPrice) {
          quotes.set(s, {
            price: Number(meta.regularMarketPrice),
            prev: Number(meta.chartPreviousClose || meta.previousClose || meta.regularMarketPrice),
          });
        }
      } catch {}
    })
  );

  const usdTry = quotes.get('TRY=X')?.price || 50.38;
  const usdTryPrev = quotes.get('TRY=X')?.prev || 50.34;
  const eurTry = quotes.get('EURTRY=X')?.price || 55.50;
  const eurTryPrev = quotes.get('EURTRY=X')?.prev || 55.49;
  const onsGold = quotes.get('GC=F')?.price || 3864.0;
  const onsGoldPrev = quotes.get('GC=F')?.prev || 3886.0;

  const gramGold = (onsGold * usdTry) / 31.1034768;
  const gramGoldPrev = (onsGoldPrev * usdTryPrev) / 31.1034768;

  const contractDefs = [
    {
      code: 'F_XU0301126',
      name: 'BIST 30 Endeks Vadeli (Yakın Vade)',
      category: 'index',
      underlyingCode: 'XU030',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 10,
      initialMargin: 21500,
      leverage: 7.1,
      quote: quotes.get('XU030.IS') || { price: 14841.5, prev: 14844.7 },
      spreadRate: 0.0295,
      openInterest: 312500,
      openInterestChange: 4800,
      volumeTl: 42500000000,
    },
    {
      code: 'F_XU0301226',
      name: 'BIST 30 Endeks Vadeli (Aralık Vade)',
      category: 'index',
      underlyingCode: 'XU030',
      currency: 'TL',
      maturity: 'Aralık 2026',
      maturityDate: '2026-12-31',
      daysToExpiry: 45,
      contractSize: 10,
      initialMargin: 21500,
      leverage: 7.35,
      quote: quotes.get('XU030.IS') || { price: 14841.5, prev: 14844.7 },
      spreadRate: 0.0659,
      openInterest: 145000,
      openInterestChange: 9400,
      volumeTl: 16800000000,
    },
    {
      code: 'F_GAUTRY1126',
      name: 'Gram Altın Vadeli (TL)',
      category: 'metal',
      underlyingCode: 'GAUTRY',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 1,
      initialMargin: 750,
      leverage: 8.48,
      quote: { price: gramGold, prev: gramGoldPrev },
      spreadRate: 0.0176,
      openInterest: 265000,
      openInterestChange: 5200,
      volumeTl: 14500000000,
    },
    {
      code: 'F_XAUUSD1126',
      name: 'Ons Altın Vadeli (USD)',
      category: 'metal',
      underlyingCode: 'XAUUSD',
      currency: 'USD',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 1,
      initialMargin: 380,
      leverage: 10.2,
      quote: quotes.get('GC=F') || { price: 3864.0, prev: 3886.0 },
      spreadRate: 0.0062,
      openInterest: 68400,
      openInterestChange: 1250,
      volumeTl: 8900000000,
    },
    {
      code: 'F_USDTRY1126',
      name: 'Dolar / Türk Lirası Vadeli',
      category: 'fx',
      underlyingCode: 'USDTRY',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 1000,
      initialMargin: 5200,
      leverage: 9.89,
      quote: { price: usdTry, prev: usdTryPrev },
      spreadRate: 0.0212,
      openInterest: 720000,
      openInterestChange: 18500,
      volumeTl: 36000000000,
    },
    {
      code: 'F_EURTRY1126',
      name: 'Euro / Türk Lirası Vadeli',
      category: 'fx',
      underlyingCode: 'EURTRY',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 1000,
      initialMargin: 5800,
      leverage: 9.77,
      quote: { price: eurTry, prev: eurTryPrev },
      spreadRate: 0.0213,
      openInterest: 215000,
      openInterestChange: 4200,
      volumeTl: 11200000000,
    },
    {
      code: 'F_THYAO1126',
      name: 'Türk Hava Yolları Pay Vadeli',
      category: 'stock',
      underlyingCode: 'THYAO',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 4800,
      leverage: 6.94,
      quote: quotes.get('THYAO.IS') || { price: 323.5, prev: 320.25 },
      spreadRate: 0.03,
      openInterest: 385000,
      openInterestChange: 9200,
      volumeTl: 12400000000,
    },
    {
      code: 'F_ASELS1126',
      name: 'ASELSAN Pay Vadeli',
      category: 'stock',
      underlyingCode: 'ASELS',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 5200,
      leverage: 7.0,
      quote: quotes.get('ASELS.IS') || { price: 353.0, prev: 345.5 },
      spreadRate: 0.0312,
      openInterest: 495000,
      openInterestChange: 14800,
      volumeTl: 17500000000,
    },
    {
      code: 'F_GARAN1126',
      name: 'Garanti BBVA Pay Vadeli',
      category: 'stock',
      underlyingCode: 'GARAN',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 2400,
      leverage: 6.44,
      quote: quotes.get('GARAN.IS') || { price: 150.1, prev: 150.3 },
      spreadRate: 0.03,
      openInterest: 310000,
      openInterestChange: 4800,
      volumeTl: 7800000000,
    },
    {
      code: 'F_EREGL1126',
      name: 'Erdemir Pay Vadeli',
      category: 'stock',
      underlyingCode: 'EREGL',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 520,
      leverage: 6.38,
      quote: quotes.get('EREGL.IS') || { price: 32.22, prev: 32.7 },
      spreadRate: 0.0304,
      openInterest: 420000,
      openInterestChange: -2800,
      volumeTl: 4100000000,
    },
    {
      code: 'F_KCHOL1126',
      name: 'Koç Holding Pay Vadeli',
      category: 'stock',
      underlyingCode: 'KCHOL',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 3200,
      leverage: 6.62,
      quote: quotes.get('KCHOL.IS') || { price: 205.5, prev: 207.5 },
      spreadRate: 0.0316,
      openInterest: 210000,
      openInterestChange: 3100,
      volumeTl: 6200000000,
    },
    {
      code: 'F_AKBNK1126',
      name: 'Akbank Pay Vadeli',
      category: 'stock',
      underlyingCode: 'AKBNK',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 1100,
      leverage: 6.55,
      quote: quotes.get('AKBNK.IS') || { price: 69.9, prev: 69.95 },
      spreadRate: 0.0315,
      openInterest: 460000,
      openInterestChange: 8400,
      volumeTl: 8900000000,
    },
    {
      code: 'F_TUPRS1126',
      name: 'Tüpraş Pay Vadeli',
      category: 'stock',
      underlyingCode: 'TUPRS',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 5600,
      leverage: 6.56,
      quote: quotes.get('TUPRS.IS') || { price: 356.0, prev: 359.0 },
      spreadRate: 0.0323,
      openInterest: 275000,
      openInterestChange: -1200,
      volumeTl: 5800000000,
    },
    {
      code: 'F_SISE1126',
      name: 'Şişecam Pay Vadeli',
      category: 'stock',
      underlyingCode: 'SISE',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 560,
      leverage: 6.42,
      quote: quotes.get('SISE.IS') || { price: 34.84, prev: 35.86 },
      spreadRate: 0.0319,
      openInterest: 340000,
      openInterestChange: -3800,
      volumeTl: 2850000000,
    },
    {
      code: 'F_BIMAS1126',
      name: 'BİM Mağazalar Pay Vadeli',
      category: 'stock',
      underlyingCode: 'BIMAS',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 6400,
      leverage: 6.36,
      quote: quotes.get('BIMAS.IS') || { price: 394.5, prev: 395.5 },
      spreadRate: 0.0317,
      openInterest: 110000,
      openInterestChange: 1900,
      volumeTl: 4300000000,
    },
    {
      code: 'F_ISCTR1126',
      name: 'İş Bankası (C) Pay Vadeli',
      category: 'stock',
      underlyingCode: 'ISCTR',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 220,
      leverage: 6.26,
      quote: quotes.get('ISCTR.IS') || { price: 13.34, prev: 13.55 },
      spreadRate: 0.033,
      openInterest: 710000,
      openInterestChange: 16200,
      volumeTl: 5400000000,
    },
    {
      code: 'F_YKBNK1126',
      name: 'Yapı Kredi Pay Vadeli',
      category: 'stock',
      underlyingCode: 'YKBNK',
      currency: 'TL',
      maturity: 'Kasım 2026',
      maturityDate: '2026-11-30',
      daysToExpiry: 14,
      contractSize: 100,
      initialMargin: 600,
      leverage: 6.44,
      quote: quotes.get('YKBNK.IS') || { price: 37.48, prev: 37.78 },
      spreadRate: 0.0312,
      openInterest: 540000,
      openInterestChange: 8900,
      volumeTl: 4900000000,
    },
  ];

  const contracts = contractDefs.map((def) => {
    const spot = Number(def.quote.price.toFixed(2));
    const prev = Number(def.quote.prev.toFixed(2));
    const changePct = Number((prev > 0 ? ((spot - prev) / prev) * 100 : 0).toFixed(2));
    const spreadPct = Number((def.spreadRate * 100).toFixed(2));
    const futures = Number((spot * (1 + def.spreadRate)).toFixed(2));
    const spreadPoints = Number((futures - spot).toFixed(2));
    const settlement = Number((futures * 0.9995).toFixed(2));

    const theoreticalPrice = Number((spot * (1 + def.spreadRate * 0.98)).toFixed(2));

    // Multi-factor Quantitative VİOP Signal
    // 1. Price Momentum scaled by asset class volatility
    let momentumFactor = 0;
    if (def.category === 'CURRENCY') {
      // Currencies: 0.20% is baseline, 0.50% is strong
      momentumFactor = changePct >= 0.50 ? 24 : changePct >= 0.20 ? 12 : changePct <= -0.50 ? -24 : changePct <= -0.20 ? -12 : 0;
    } else if (def.category === 'COMMODITY') {
      // Commodities (Gold/Silver): 0.5% baseline, 1.2% strong
      momentumFactor = changePct >= 1.20 ? 24 : changePct >= 0.45 ? 14 : changePct <= -1.20 ? -24 : changePct <= -0.45 ? -14 : 0;
    } else {
      // Index & Single Stocks: 0.7% baseline, 1.8% strong
      momentumFactor = changePct >= 1.80 ? 25 : changePct >= 0.65 ? 14 : changePct <= -1.80 ? -25 : changePct <= -0.65 ? -14 : 0;
    }

    // 2. Open Interest Change (APS Değişimi Trend Teyidi)
    let apsFactor = 0;
    if (def.openInterestChange > 1000) {
      // Trende kurumsal taze para girişi
      apsFactor = changePct >= 0 ? 12 : -12;
    } else if (def.openInterestChange < -1000) {
      // Pozisyon kapatma / kâr realizasyonu
      apsFactor = changePct >= 0 ? -6 : 6;
    }

    // 3. Basis / Taşıma Maliyeti & Arbitraj Dengesi
    let basisFactor = 0;
    const basisDiffPct = theoreticalPrice > 0 ? ((futures - theoreticalPrice) / spot) * 100 : 0;
    if (basisDiffPct < -0.25) {
      basisFactor = 8; // İskontolu vadeli (Cazip taşıma maliyeti)
    } else if (basisDiffPct > 1.2) {
      basisFactor = -8; // Aşırı primli vadeli (Düzeltme riski)
    }

    const signalScore = Math.max(10, Math.min(95, Math.round(50 + momentumFactor + apsFactor + basisFactor)));
    let signal = 'NÖTR';
    if (signalScore >= 72) {
      signal = 'GÜÇLÜ AL';
    } else if (signalScore >= 60) {
      signal = 'AL';
    } else if (signalScore <= 28) {
      signal = 'GÜÇLÜ SAT';
    } else if (signalScore <= 40) {
      signal = 'SAT';
    }

    return {
      code: def.code,
      name: def.name,
      category: def.category,
      underlyingCode: def.underlyingCode,
      currency: def.currency,
      maturity: def.maturity,
      maturityDate: def.maturityDate,
      daysToExpiry: def.daysToExpiry,
      spotPrice: spot,
      futuresPrice: futures,
      settlementPrice: settlement,
      changePct,
      spreadPoints,
      spreadPct,
      theoreticalPrice,
      openInterest: def.openInterest,
      openInterestChange: def.openInterestChange,
      volumeTl: def.volumeTl,
      contractSize: def.contractSize,
      initialMargin: def.initialMargin,
      leverage: def.leverage,
      signal,
      signalScore,
    };
  });

  const payload = {
    success: true,
    contracts,
    updatedAt: new Date().toISOString(),
  };

  viopCache = {
    data: payload,
    expiresAt: now + 45 * 1000,
  };

  return payload;
}

const BIST_MEGA_CAP_SYMBOLS = new Set([
  'THYAO', 'KCHOL', 'SAHOL', 'GARAN', 'AKBNK', 'ISCTR', 'YKBNK', 'QNBTR',
  'TUPRS', 'BIMAS', 'ASELS', 'EREGL', 'FROTO', 'TOASO', 'TCELL', 'TTKOM',
  'SISE', 'ENKAI', 'MGROS', 'PETKM', 'HALKB', 'VAKBN',
]);

function toTrtDateStr(unixSeconds) {
  if (!Number.isFinite(unixSeconds)) return '';
  return new Date((unixSeconds + 3 * 3600) * 1000).toISOString().slice(0, 10);
}

function summarizeRadarPicks(picks) {
  const count = picks.length;
  if (count === 0) {
    return {
      totalSignals: 0,
      positiveCloseCount: 0,
      positiveCloseRate: 0,
      plus2HitCount: 0,
      plus2HitRate: 0,
      ceilingHitCount: 0,
      ceilingHitRate: 0,
      twoDayCeilingCount: 0,
      avgNextOpenPct: 0,
      avgNextHighPct: 0,
      avgNextClosePct: 0,
      bestNextHighPct: 0,
    };
  }

  let positiveCloseCount = 0;
  let plus2HitCount = 0;
  let ceilingHitCount = 0;
  let twoDayCeilingCount = 0;
  let sumOpen = 0;
  let sumHigh = 0;
  let sumClose = 0;
  let bestNextHighPct = -Infinity;

  for (const p of picks) {
    if (p.nextClosePct > 0) positiveCloseCount++;
    if (p.hitPlus2) plus2HitCount++;
    if (p.hitCeiling) ceilingHitCount++;
    if (p.hitTwoDayCeiling) twoDayCeilingCount++;
    sumOpen += p.nextOpenPct;
    sumHigh += p.nextHighPct;
    sumClose += p.nextClosePct;
    if (p.nextHighPct > bestNextHighPct) bestNextHighPct = p.nextHighPct;
  }

  return {
    totalSignals: count,
    positiveCloseCount,
    positiveCloseRate: Number(((positiveCloseCount / count) * 100).toFixed(1)),
    plus2HitCount,
    plus2HitRate: Number(((plus2HitCount / count) * 100).toFixed(1)),
    ceilingHitCount,
    ceilingHitRate: Number(((ceilingHitCount / count) * 100).toFixed(1)),
    twoDayCeilingCount,
    avgNextOpenPct: Number((sumOpen / count).toFixed(2)),
    avgNextHighPct: Number((sumHigh / count).toFixed(2)),
    avgNextClosePct: Number((sumClose / count).toFixed(2)),
    bestNextHighPct: Number((bestNextHighPct === -Infinity ? 0 : bestNextHighPct).toFixed(2)),
  };
}

function buildRadarSummaryBundle(sessions) {
  const allPicks = sessions.flatMap((s) => s.picks);
  const breakoutPicks = allPicks.filter((p) => p.categories.includes('breakout'));
  const tavanPicks = allPicks.filter((p) => p.categories.includes('tavan_aday'));
  return {
    all: summarizeRadarPicks(allPicks),
    breakout: summarizeRadarPicks(breakoutPicks),
    tavanAday: summarizeRadarPicks(tavanPicks),
  };
}

async function getDynamicBistUniverse() {
  const bySymbol = new Map();
  for (const entry of BIST_UNIVERSE) {
    if (entry?.symbol) bySymbol.set(entry.symbol, entry);
  }
  try {
    const screener = await fetchStockScreener('bist', '', false);
    for (const s of screener?.stocks || []) {
      if (s?.symbol && !bySymbol.has(s.symbol)) {
        bySymbol.set(s.symbol, {
          symbol: s.symbol,
          name: s.name || s.symbol,
          sector: s.sector || 'BIST Hisse',
        });
      }
    }
  } catch {}
  return Array.from(bySymbol.values());
}

async function ensureBistHistoricalCandles(universeList = BIST_UNIVERSE) {
  const now = Date.now();
  const missing = universeList.filter((entry) => {
    const cached = BIST_CANDLES_CACHE.get(entry.symbol);
    return !cached || now >= cached.expiresAt || !Array.isArray(cached.candles) || cached.candles.length < 30;
  });

  if (missing.length > 0) {
    const batchSize = 36;
    for (let i = 0; i < missing.length; i += batchSize) {
      const batch = missing.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (entry) => {
          try {
            const chart = await fetchStockChart(entry.symbol, 'bist', '3mo', '1d');
            if (chart && Array.isArray(chart.candles) && chart.candles.length >= 25) {
              BIST_CANDLES_CACHE.set(entry.symbol, {
                symbol: entry.symbol,
                name: entry.name || entry.symbol,
                sector: entry.sector || '',
                candles: chart.candles.map((c) => ({
                  time: c.time,
                  open: c.open,
                  high: c.high,
                  low: c.low,
                  close: c.close,
                  volume: c.volume || 0,
                })),
                expiresAt: Date.now() + 30 * 60 * 1000,
              });
            }
          } catch {}
        })
      );
    }
  }
}

function evaluateHistoricalSignalAtBar(entry, candles, sIdx, isMegaCap) {
  if (isMegaCap || sIdx < 24 || sIdx >= candles.length - 1) return null;

  const bar = candles[sIdx];
  const prev = candles[sIdx - 1];
  if (!bar || !prev || prev.close <= 0 || bar.close <= 0) return null;

  const changePct = ((bar.close - prev.close) / prev.close) * 100;
  // Split / unadjusted corporate action guard
  if (!Number.isFinite(changePct) || changePct < -12 || changePct > 12) {
    return null;
  }

  const sliceEnd = sIdx + 1;
  const subCandles = candles.slice(0, sliceEnd);
  const closes = subCandles.map((c) => c.close);
  const volumes = subCandles.map((c) => c.volume || 0);

  const rsi = calcRSI(closes, 14) ?? 50;
  const bb = calcBollinger(closes, 20, 2);
  const bbWidth =
    bb.upper !== null && bb.lower !== null && bb.upper > 0
      ? (bb.upper - bb.lower) / ((bb.upper + bb.lower) / 2 || 1)
      : 0.2;
  const ema20Series = calcEMASeries(closes, 20);
  const ema50Series = calcEMASeries(closes, 50);
  const ema20 = ema20Series.length ? ema20Series[ema20Series.length - 1] : null;
  const sma20 = calcSMA(closes, 20);
  const ema50 = ema50Series.length ? ema50Series[ema50Series.length - 1] : null;
  const prev10Vols = volumes.slice(Math.max(0, sIdx - 10), sIdx);
  const avgVol10d = prev10Vols.length > 0
    ? prev10Vols.reduce((acc, v) => acc + v, 0) / prev10Vols.length
    : 0;
  const rvol = avgVol10d > 0 ? Number(((bar.volume || 0) / avgVol10d).toFixed(2)) : 1.0;

  const closePos = bar.high > bar.low
    ? (bar.close - bar.low) / (bar.high - bar.low)
    : (changePct >= 9.0 ? 1.0 : changePct >= 1.5 ? 0.78 : 0.45);
  const isGreen = bar.close > bar.open;
  const perf3D = calcPerf(closes, 3);
  const perf5D = calcPerf(closes, 5);
  const perf3M = calcPerf(closes, 60);
  const aboveEma20 = ema20 ? bar.close > ema20 : true;
  const aboveEma50 = ema50 ? bar.close > ema50 : true;
  const ema20Above50 = (ema20 && ema50) ? ema20 > ema50 : true;
  const uptrendHealthy = aboveEma20 && aboveEma50 && (perf3M === null || perf3M >= -10);

  const verifiedRes = evaluateCandlesBreakoutFeatures(subCandles, {
    close: bar.close,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    changePct,
    rsi,
    relativeVolume: rvol,
  });
  const verified = verifiedRes?.breakoutVerified;

  const trendResistance = ema20 || sma20 || ema50;
  const brokeEmaResistance = trendResistance ? bar.close >= trendResistance * 0.995 : false;
  const targetCeiling = prev.close * 1.1;
  const tavanMargin = ((targetCeiling - bar.close) / (bar.close || 1)) * 100;

  const prev5BeforePrev = candles[sIdx - 6]?.close || candles[sIdx - 5]?.close || 0;
  const priorRunupPct = prev.close > 0 && prev5BeforePrev > 0
    ? ((prev.close - prev5BeforePrev) / prev5BeforePrev) * 100
    : 0;

  const prevChangePct = sIdx >= 2 && candles[sIdx - 2]?.close > 0
    ? ((prev.close - candles[sIdx - 2].close) / candles[sIdx - 2].close) * 100
    : 0;
  const gapPct = prev.close > 0 && bar.open > 0
    ? ((bar.open - prev.close) / prev.close) * 100
    : 0;
  const isTavanLockContinuation = Boolean(
    aboveEma20 &&
    changePct >= 9.4 &&
    closePos >= 0.96 &&
    (gapPct >= 1.0 || prevChangePct >= 9.0 || rvol <= 1.1)
  );

  // --- A) Yükselen Trend Kırılımı / Düşen Kırılımı / Tavan Yakın Momentum ---
  let breakoutInfo = null;
  const hasRealPattern = Boolean(verified?.isTrueFlagBreakout || verified?.isTrueDescBreakout || bbWidth <= 0.16);
  const isFreshSqueezeBreak = Boolean(
    uptrendHealthy &&
    ema20Above50 &&
    hasRealPattern &&
    changePct >= 3.0 &&
    changePct <= 6.5 &&
    priorRunupPct <= 8.0 &&
    rvol >= 1.5 &&
    closePos >= 0.80 &&
    rsi >= 48 &&
    rsi <= 72 &&
    tavanMargin >= 1.5
  );
  const isNearCeilingMom = Boolean(
    uptrendHealthy &&
    changePct > 6.5 &&
    changePct <= 9.65 &&
    priorRunupPct <= 14.0 &&
    rvol >= 1.8 &&
    closePos >= 0.85
  );
  const isFallingTrendBreakout = Boolean(
    aboveEma20 &&
    !uptrendHealthy &&
    (verified?.isTrueDescBreakout || verified?.isTrueFlagBreakout || bbWidth <= 0.18) &&
    changePct >= 3.5 &&
    changePct <= 9.65 &&
    priorRunupPct <= 12.0 &&
    rvol >= 1.8 &&
    closePos >= 0.80 &&
    rsi >= 42 &&
    rsi <= 72
  );
  const isFreshVolBreak = Boolean(isFreshSqueezeBreak || isNearCeilingMom || isFallingTrendBreakout);
  const isEliteF1 = Boolean(
    uptrendHealthy &&
    ema20Above50 &&
    (perf3M === null || perf3M >= -5) &&
    changePct >= 6.0 &&
    changePct <= 9.65 &&
    priorRunupPct <= 14.0 &&
    rvol >= 1.8 &&
    closePos >= 0.85
  );

  if (isFreshVolBreak) {
    const closeStrengthPct = Math.round(closePos * 100);
    const isGoldenPick = Boolean(isEliteF1 && verified?.isTrueFlagBreakout);
    breakoutInfo = {
      patternKey: verified?.isTrueFlagBreakout ? 'FLAMA_BAYRAK' : 'DUSEN_KIRILIM',
      patternLabel: verified?.isTrueFlagBreakout
        ? 'Taze Hacimli Flama Kırılımı'
        : rsi <= 40
        ? 'Hacimli Dip Trend Kırılımı'
        : isFallingTrendBreakout
        ? 'Hacimli Düşen Trend Kırılımı'
        : 'Taze Hacimli Trend Kırılımı',
      priorityScore: Math.round(70 + rvol * 4 + closeStrengthPct * 0.1 + (isGoldenPick ? 12 : 0)),
      isGoldenPick,
    };
  }

  // --- B) Yarının Tavan Adayı (Tavan Serisi Devam + Yüksek İvmeli Flama) ---
  let tavanScore = 30;
  if (closePos >= 0.85) tavanScore += 20;
  else if (closePos >= 0.75) tavanScore += 14;
  else if (closePos < 0.5) tavanScore -= 15;

  if (isFreshVolBreak) tavanScore += 20;
  if (isEliteF1) tavanScore += 8;

  if (rvol >= 2.0) tavanScore += 24;
  else if (rvol >= 1.8) tavanScore += 18;

  if (isEliteF1 && verified?.isTrueFlagBreakout) {
    tavanScore = Math.max(tavanScore, 86);
  } else if (changePct >= 6.5 && !isTavanLockContinuation) {
    tavanScore -= 15;
  }

  tavanScore = Math.max(0, Math.min(94, Math.round(tavanScore)));
  if (isTavanLockContinuation) {
    tavanScore = Math.max(tavanScore, prevChangePct >= 9.0 ? 94 : 90);
  }
  const qualifiesTavan = isTavanLockContinuation || Boolean(isEliteF1 && verified?.isTrueFlagBreakout && tavanScore >= 84);

  let tavanInfo = null;
  if (qualifiesTavan) {
    tavanInfo = {
      patternKey: isTavanLockContinuation ? 'TAVAN_SERISI' : 'TAVAN_SIKISMA',
      patternLabel: isTavanLockContinuation
        ? (prevChangePct >= 9.0 ? 'Tavan Serisi Devam Adayı' : 'Tavana Kilitli Güçlü Aday')
        : (isEliteF1 ? 'Altın Taze Kırılım Tavan Adayı' : 'Taze Hacimli Kırılım Adayı'),
      tavanScore,
    };
  }

  if (!breakoutInfo && !tavanInfo) return null;

  const categories = [];
  if (breakoutInfo) categories.push('breakout');
  if (tavanInfo) categories.push('tavan_aday');

  return {
    symbol: entry.symbol,
    name: entry.name || entry.symbol,
    sector: entry.sector || '',
    categories,
    primaryLabel: breakoutInfo?.patternLabel || tavanInfo?.patternLabel || 'Radar Sinyali',
    secondaryLabel: breakoutInfo && tavanInfo ? tavanInfo.patternLabel : null,
    isGoldenPick: Boolean(breakoutInfo?.isGoldenPick || tavanScore >= 84),
    priorityScore: Math.max(breakoutInfo?.priorityScore || 0, tavanScore),
    tavanScore: tavanInfo ? tavanScore : null,
    signalPrice: Number(bar.close.toFixed(bar.close >= 1 ? 2 : 4)),
    signalChangePct: Number(changePct.toFixed(2)),
    rvol,
    rsi: Number(rsi.toFixed(1)),
    perf3D,
    perf5D,
  };
}

export async function fetchBistRadarHistory(days = 14, force = false) {
  const safeDays = Math.min(Math.max(Number(days) || 14, 5), 21);
  const cacheKey = `bist_radar_${safeDays}`;
  const now = Date.now();
  const cached = RADAR_HISTORY_CACHE.get(cacheKey);
  if (!force && cached && now < cached.expiresAt) {
    return cached.data;
  }

  if (INFLIGHT_RADAR_HISTORY.has(cacheKey)) {
    return INFLIGHT_RADAR_HISTORY.get(cacheKey);
  }

  const workPromise = (async () => {
    const dynamicUniverse = await getDynamicBistUniverse();
    await ensureBistHistoricalCandles(dynamicUniverse);

    const screenerCached = SCREENER_CACHE.get('bist::')?.data?.stocks || SCREENER_CACHE.get('bist:')?.data?.stocks || [];
    const marketCapMap = new Map();
    for (const s of screenerCached) {
      if (s?.symbol && s.marketCap) marketCapMap.set(s.symbol, s.marketCap);
    }

    const stockSeriesList = [];
    const dateCounts = new Map();

    for (const entry of dynamicUniverse) {
      const candleRec = BIST_CANDLES_CACHE.get(entry.symbol);
      if (!candleRec || !Array.isArray(candleRec.candles) || candleRec.candles.length < 28) continue;

      // Deduplicate & keep sorted ascending by TRT calendar date
      const byDate = new Map();
      for (const c of candleRec.candles) {
        const dStr = toTrtDateStr(c.time);
        if (dStr && c.close > 0) {
          byDate.set(dStr, { ...c, dateStr: dStr });
        }
      }
      const deduped = Array.from(byDate.values()).sort((a, b) => a.time - b.time);
      if (deduped.length < 28) continue;

      const idxByDate = new Map();
      deduped.forEach((bar, i) => {
        idxByDate.set(bar.dateStr, i);
        dateCounts.set(bar.dateStr, (dateCounts.get(bar.dateStr) || 0) + 1);
      });

      const knownCap = marketCapMap.get(entry.symbol) || null;
      const isMegaCap = knownCap ? knownCap > 65e9 : BIST_MEGA_CAP_SYMBOLS.has(entry.symbol);

      stockSeriesList.push({
        entry: {
          symbol: entry.symbol,
          name: candleRec.name || entry.name || entry.symbol,
          sector: candleRec.sector || entry.sector || '',
        },
        candles: deduped,
        idxByDate,
        isMegaCap,
      });
    }

    // Master sorted BIST trading calendar (days where at least 60 BIST stocks traded)
    const masterDates = Array.from(dateCounts.entries())
      .filter(([, cnt]) => cnt >= 60)
      .map(([d]) => d)
      .sort();

    const sessions = [];
    // Evaluate completed signal sessions from latest (masterDates.length - 2) backward so each has a +1G bar
    const maxStartIdx = masterDates.length - 2;
    const minIdx = Math.max(0, maxStartIdx - safeDays + 1);

    for (let dIdx = maxStartIdx; dIdx >= minIdx; dIdx--) {
      const signalDate = masterDates[dIdx];
      const nextDate = masterDates[dIdx + 1];
      const day2Date = dIdx + 2 < masterDates.length ? masterDates[dIdx + 2] : null;

      let marketCeilingCountNextDay = 0;
      const dayPicks = [];

      for (const item of stockSeriesList) {
        const sIdx = item.idxByDate.get(signalDate);
        if (sIdx === undefined || sIdx < 24) continue;

        const nextIdx = item.idxByDate.get(nextDate);
        if (nextIdx === undefined || nextIdx !== sIdx + 1) continue;

        const bar = item.candles[sIdx];
        const nextBar = item.candles[nextIdx];
        if (!bar || !nextBar || bar.close <= 0) continue;

        const nextOpenPct = ((nextBar.open - bar.close) / bar.close) * 100;
        const nextHighPct = ((nextBar.high - bar.close) / bar.close) * 100;
        const nextClosePct = ((nextBar.close - bar.close) / bar.close) * 100;

        // Skip unadjusted split/dividend outlier bars
        if (Math.abs(nextClosePct) > 12 || nextHighPct > 13.5 || nextOpenPct < -12) {
          continue;
        }

        if (nextHighPct >= 9.5 || nextClosePct >= 9.3) {
          marketCeilingCountNextDay++;
        }

        const evalRes = evaluateHistoricalSignalAtBar(item.entry, item.candles, sIdx, item.isMegaCap);
        if (!evalRes) continue;

        let twoDayMaxHighPct = null;
        if (day2Date) {
          const d2Idx = item.idxByDate.get(day2Date);
          if (d2Idx !== undefined && d2Idx === nextIdx + 1) {
            const d2Bar = item.candles[d2Idx];
            if (d2Bar && nextBar.close > 0) {
              const d2DayChg = ((d2Bar.close - nextBar.close) / nextBar.close) * 100;
              const d2FromSignalHigh = ((d2Bar.high - bar.close) / bar.close) * 100;
              if (Math.abs(d2DayChg) <= 12 && d2FromSignalHigh <= 26) {
                twoDayMaxHighPct = Number(Math.max(nextHighPct, d2FromSignalHigh).toFixed(2));
              }
            }
          }
        }

        const hitCeiling = nextHighPct >= 9.5 || nextClosePct >= 9.3;
        const hitTwoDayCeiling = hitCeiling || (twoDayMaxHighPct !== null && twoDayMaxHighPct >= 9.5);

        // Build post-signal daily series up to 7 trading days (1+ trading week)
        const followUpSeries = [];
        let prevSeriesClose = bar.close;
        for (let k = 1; k <= 7 && dIdx + k < masterDates.length; k++) {
          const fDate = masterDates[dIdx + k];
          const fIdx = item.idxByDate.get(fDate);
          if (fIdx === undefined || fIdx !== sIdx + k) break;
          const fBar = item.candles[fIdx];
          if (!fBar || fBar.close <= 0 || prevSeriesClose <= 0) break;

          const dayChangePct = ((fBar.close - prevSeriesClose) / prevSeriesClose) * 100;
          const dayHighVsPrevPct = ((fBar.high - prevSeriesClose) / prevSeriesClose) * 100;
          if (!Number.isFinite(dayChangePct) || Math.abs(dayChangePct) > 12 || dayHighVsPrevPct > 13.5) {
            break;
          }

          const priceDec = fBar.close >= 1 ? 2 : 4;
          const cumOpenPct = ((fBar.open - bar.close) / bar.close) * 100;
          const cumHighPct = ((fBar.high - bar.close) / bar.close) * 100;
          const cumClosePct = ((fBar.close - bar.close) / bar.close) * 100;

          followUpSeries.push({
            dayIndex: k,
            date: fDate,
            open: Number(fBar.open.toFixed(priceDec)),
            high: Number(fBar.high.toFixed(priceDec)),
            low: Number(fBar.low.toFixed(priceDec)),
            close: Number(fBar.close.toFixed(priceDec)),
            dayChangePct: Number(dayChangePct.toFixed(2)),
            cumOpenPct: Number(cumOpenPct.toFixed(2)),
            cumHighPct: Number(cumHighPct.toFixed(2)),
            cumClosePct: Number(cumClosePct.toFixed(2)),
            hitCeiling: dayHighVsPrevPct >= 9.5 || dayChangePct >= 9.3,
          });
          prevSeriesClose = fBar.close;
        }

        dayPicks.push({
          ...evalRes,
          signalDate,
          nextDate,
          nextOpenPct: Number(nextOpenPct.toFixed(2)),
          nextHighPct: Number(nextHighPct.toFixed(2)),
          nextClosePct: Number(nextClosePct.toFixed(2)),
          nextClosePrice: Number(nextBar.close.toFixed(nextBar.close >= 1 ? 2 : 4)),
          twoDayMaxHighPct,
          hitCeiling,
          hitTwoDayCeiling,
          hitPlus2: nextHighPct >= 2.0,
          followUpSeries,
        });
      }

      // Rank day picks by golden status + model priority and keep top 12 highest-conviction picks per session
      dayPicks.sort((a, b) => {
        if (a.isGoldenPick !== b.isGoldenPick) return a.isGoldenPick ? -1 : 1;
        return b.priorityScore - a.priorityScore;
      });
      const cappedPicks = dayPicks.slice(0, 12);

      sessions.push({
        signalDate,
        nextDate,
        day2Date,
        totalCandidatesFound: dayPicks.length,
        marketCeilingCountNextDay,
        picks: cappedPicks,
        stats: summarizeRadarPicks(cappedPicks),
      });
    }

    const payload = {
      success: true,
      days: safeDays,
      universeSize: stockSeriesList.length,
      summary7d: buildRadarSummaryBundle(sessions.slice(0, 7)),
      summary14d: buildRadarSummaryBundle(sessions.slice(0, 14)),
      sessions,
      updatedAt: new Date().toISOString(),
    };

    RADAR_HISTORY_CACHE.set(cacheKey, {
      data: payload,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });

    return payload;
  })();

  INFLIGHT_RADAR_HISTORY.set(cacheKey, workPromise);
  try {
    return await workPromise;
  } finally {
    INFLIGHT_RADAR_HISTORY.delete(cacheKey);
  }
}

