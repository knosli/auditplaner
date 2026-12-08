// ═══ CONSTANTS ═══
const SK='anliker_v4';
const DEPT_MAP={'TB':'Tiefbau Luzern','EB_LU':'Erneuerungsbau Luzern','HB_LU':'Hochbau Luzern','EB_ZH':'Erneuerungsbau Zürich','HB_ZH':'Hochbau Zürich','HB_ML':'Hochbau Mittelland','ABD':'Abdichtungen','BS':'Niederlassung Basel','LAN':'Niederlassung Langenthal','OLT':'Niederlassung Olten','WH':'Niederlassung Winterthur','LW':'Läderrach Weibel AG','IB':'Interbohr AG','ASP':'Anliker Spezialitäten AG','TT':'Terratech AG','GU':'Generalunternehmung'};
// Werkhof-Reiter: nur '12 WH' wird als Werkhof erkannt
const WH_SHEET_NAMES=['12 WH','12WH','12WH ','WH'];
// Diese Reiter werden IMMER nur gezählt (keine Baustellen, nur Auditor-Gutschrift)
const GHOST_SHEETS=['14 IB','14IB','15 ASP','15ASP','IB','ASP'];
const ALL_DEPTS=['Tiefbau Luzern','Erneuerungsbau Luzern','Hochbau Luzern','Erneuerungsbau Zürich','Hochbau Zürich','Hochbau Mittelland','Abdichtungen','Niederlassung Basel','Niederlassung Langenthal','Niederlassung Olten','Niederlassung Winterthur','Läderrach Weibel AG','Interbohr AG','Anliker Spezialitäten AG','Terratech AG','Generalunternehmung','Werkhöfe'];
const AC=['#EF4444','#D97706','#7C3AED','#EC4899','#059669','#DC2626','#9333EA','#B45309'];
let persons=JSON.parse(localStorage.getItem('anliker_persons')||'[]');
let beratPlan=JSON.parse(localStorage.getItem('anliker_berat_plan')||'[]');
// beratPlan: [{id, bsId, date, auditor, note}]
let auditorMeta=JSON.parse(localStorage.getItem('anliker_aud_meta')||'{}');
// auditorMeta[name] = {title, sollAudits, qms, ums, ams}
function saveAudMeta(){localStorage.setItem('anliker_aud_meta',JSON.stringify(auditorMeta));saveNow();}
let auditorColors=JSON.parse(localStorage.getItem('auditorColors')||'{}');
function aC(a){return auditorColors[a]||AC[auditors.indexOf(a)%AC.length]||'#6366F1';}
function saveAudColor(name,col){
  auditorColors[name]=col;
  localStorage.setItem('auditorColors',JSON.stringify(auditorColors));
  renderAudTags();renderAuditors();
  // Sync to Supabase so all users see same colors
  save();
}
const DC={'Tiefbau Luzern':'#1D4ED8','Erneuerungsbau Luzern':'#0369A1','Hochbau Luzern':'#0F766E','Erneuerungsbau Zürich':'#15803D','Hochbau Zürich':'#16A34A','Hochbau Mittelland':'#4D7C0F','Abdichtungen':'#7E22CE','Niederlassung Basel':'#BE185D','Niederlassung Langenthal':'#B91C1C','Niederlassung Olten':'#C2410C','Niederlassung Winterthur':'#D97706','Läderrach Weibel AG':'#5B21B6','Interbohr AG':'#0F766E','Anliker Spezialitäten AG':'#854D0E','Terratech AG':'#374151','Generalunternehmung':'#44403C'};
const AUDITOR_CODES={'ag':'Alain Groelly','mk':'Matthias Knotz','rr':'René Rottenberger','nm':'Niklaus Meier'};
const PLZ={3000:{lat:46.948,lng:7.447},3005:{lat:46.951,lng:7.457},3006:{lat:46.944,lng:7.463},3007:{lat:46.943,lng:7.437},3008:{lat:46.938,lng:7.428},3010:{lat:46.951,lng:7.442},3012:{lat:46.955,lng:7.425},3013:{lat:46.958,lng:7.452},3014:{lat:46.933,lng:7.422},3018:{lat:46.934,lng:7.394},3027:{lat:46.928,lng:7.371},3052:{lat:46.969,lng:7.479},3053:{lat:46.972,lng:7.494},3065:{lat:46.987,lng:7.537},3072:{lat:46.930,lng:7.491},3073:{lat:46.922,lng:7.499},3074:{lat:46.913,lng:7.496},3076:{lat:46.903,lng:7.474},3084:{lat:46.912,lng:7.524},3098:{lat:46.876,lng:7.479},3110:{lat:46.878,lng:7.559},3122:{lat:46.891,lng:7.553},3123:{lat:46.882,lng:7.534},3124:{lat:46.894,lng:7.534},3125:{lat:46.896,lng:7.511},3127:{lat:46.866,lng:7.524},3132:{lat:46.862,lng:7.553},3172:{lat:46.873,lng:7.433},3174:{lat:46.866,lng:7.413},3175:{lat:46.861,lng:7.452},3176:{lat:46.843,lng:7.424},3177:{lat:46.831,lng:7.439},3178:{lat:46.826,lng:7.455},3179:{lat:46.820,lng:7.422},3182:{lat:46.856,lng:7.482},3184:{lat:46.838,lng:7.487},3185:{lat:46.840,lng:7.500},3186:{lat:46.849,lng:7.511},3202:{lat:46.990,lng:7.400},3203:{lat:46.994,lng:7.383},3204:{lat:47.007,lng:7.381},3205:{lat:47.013,lng:7.391},3206:{lat:47.018,lng:7.401},3207:{lat:47.024,lng:7.412},3208:{lat:47.009,lng:7.408},3210:{lat:46.998,lng:7.431},3212:{lat:46.975,lng:7.414},3213:{lat:46.970,lng:7.398},3214:{lat:46.964,lng:7.380},3215:{lat:46.968,lng:7.367},3216:{lat:46.957,lng:7.349},3250:{lat:47.138,lng:7.243},3251:{lat:47.131,lng:7.266},3252:{lat:47.128,lng:7.238},3253:{lat:47.121,lng:7.243},3254:{lat:47.132,lng:7.228},3255:{lat:47.144,lng:7.215},3256:{lat:47.150,lng:7.232},3257:{lat:47.141,lng:7.204},3270:{lat:47.055,lng:7.173},3271:{lat:47.047,lng:7.162},3272:{lat:47.060,lng:7.148},3273:{lat:47.038,lng:7.157},3274:{lat:47.044,lng:7.144},3280:{lat:46.995,lng:7.158},3282:{lat:46.998,lng:7.131},3283:{lat:47.006,lng:7.140},3284:{lat:47.009,lng:7.156},3285:{lat:47.018,lng:7.169},3286:{lat:47.019,lng:7.150},3292:{lat:47.067,lng:7.195},3293:{lat:47.060,lng:7.185},3294:{lat:47.047,lng:7.179},3295:{lat:47.041,lng:7.187},
4000:{lat:47.557,lng:7.593},4001:{lat:47.557,lng:7.593},4002:{lat:47.557,lng:7.593},4003:{lat:47.551,lng:7.587},4004:{lat:47.551,lng:7.587},4005:{lat:47.561,lng:7.600},4006:{lat:47.565,lng:7.601},4009:{lat:47.543,lng:7.587},4010:{lat:47.557,lng:7.593},4012:{lat:47.561,lng:7.582},4013:{lat:47.563,lng:7.578},4020:{lat:47.556,lng:7.617},4021:{lat:47.556,lng:7.617},4023:{lat:47.549,lng:7.618},4024:{lat:47.546,lng:7.619},4025:{lat:47.542,lng:7.618},4026:{lat:47.537,lng:7.618},4027:{lat:47.532,lng:7.614},4028:{lat:47.527,lng:7.614},4029:{lat:47.522,lng:7.612},4031:{lat:47.568,lng:7.602},4032:{lat:47.568,lng:7.610},4033:{lat:47.574,lng:7.614},4034:{lat:47.576,lng:7.623},4035:{lat:47.575,lng:7.632},4036:{lat:47.572,lng:7.638},4037:{lat:47.566,lng:7.638},4038:{lat:47.560,lng:7.638},4040:{lat:47.555,lng:7.569},4041:{lat:47.547,lng:7.570},4042:{lat:47.543,lng:7.560},4051:{lat:47.552,lng:7.598},4052:{lat:47.557,lng:7.596},4053:{lat:47.549,lng:7.602},4054:{lat:47.545,lng:7.600},4055:{lat:47.541,lng:7.598},4056:{lat:47.568,lng:7.578},4057:{lat:47.571,lng:7.591},4058:{lat:47.580,lng:7.596},4059:{lat:47.544,lng:7.578},4060:{lat:47.569,lng:7.567},4061:{lat:47.573,lng:7.574},4062:{lat:47.578,lng:7.567},4063:{lat:47.580,lng:7.574},4070:{lat:47.563,lng:7.649},4075:{lat:47.552,lng:7.649},4076:{lat:47.546,lng:7.656},4101:{lat:47.522,lng:7.598},4102:{lat:47.518,lng:7.608},4103:{lat:47.513,lng:7.598},4104:{lat:47.505,lng:7.597},4105:{lat:47.497,lng:7.597},4106:{lat:47.491,lng:7.601},4107:{lat:47.487,lng:7.608},4108:{lat:47.482,lng:7.618},4109:{lat:47.478,lng:7.628},4112:{lat:47.462,lng:7.657},4114:{lat:47.449,lng:7.648},4115:{lat:47.439,lng:7.642},4116:{lat:47.430,lng:7.638},4117:{lat:47.420,lng:7.635},4118:{lat:47.416,lng:7.618},4119:{lat:47.412,lng:7.607},4123:{lat:47.530,lng:7.570},4124:{lat:47.530,lng:7.560},4125:{lat:47.521,lng:7.560},4126:{lat:47.514,lng:7.562},4127:{lat:47.505,lng:7.563},4128:{lat:47.497,lng:7.572},4129:{lat:47.490,lng:7.570},4132:{lat:47.515,lng:7.543},4133:{lat:47.508,lng:7.535},4142:{lat:47.508,lng:7.618},4143:{lat:47.500,lng:7.625},4144:{lat:47.493,lng:7.635},4145:{lat:47.488,lng:7.648},4146:{lat:47.480,lng:7.651},4147:{lat:47.476,lng:7.664},4148:{lat:47.469,lng:7.669},4153:{lat:47.549,lng:7.611},4500:{lat:47.208,lng:7.533},4501:{lat:47.208,lng:7.533},4502:{lat:47.202,lng:7.542},4503:{lat:47.194,lng:7.548},4512:{lat:47.185,lng:7.561},4513:{lat:47.177,lng:7.569},4514:{lat:47.170,lng:7.578},4515:{lat:47.160,lng:7.582},4522:{lat:47.206,lng:7.518},4523:{lat:47.196,lng:7.511},4524:{lat:47.188,lng:7.503},4525:{lat:47.179,lng:7.494},4526:{lat:47.171,lng:7.484},4528:{lat:47.196,lng:7.575},4532:{lat:47.214,lng:7.562},4533:{lat:47.220,lng:7.553},4534:{lat:47.226,lng:7.543},4535:{lat:47.230,lng:7.533},4536:{lat:47.235,lng:7.523},4537:{lat:47.238,lng:7.511},4538:{lat:47.242,lng:7.500},4539:{lat:47.246,lng:7.488},4542:{lat:47.254,lng:7.476},4543:{lat:47.261,lng:7.466},4552:{lat:47.188,lng:7.510},4553:{lat:47.180,lng:7.513},4554:{lat:47.172,lng:7.515},4556:{lat:47.165,lng:7.514},4557:{lat:47.158,lng:7.519},4558:{lat:47.150,lng:7.521},4562:{lat:47.143,lng:7.516},4563:{lat:47.136,lng:7.511},4564:{lat:47.129,lng:7.507},4565:{lat:47.123,lng:7.502},4566:{lat:47.116,lng:7.498},4571:{lat:47.109,lng:7.491},4572:{lat:47.102,lng:7.487},4573:{lat:47.096,lng:7.480},4574:{lat:47.090,lng:7.474},4575:{lat:47.083,lng:7.468},4576:{lat:47.077,lng:7.461},4577:{lat:47.070,lng:7.455},4578:{lat:47.064,lng:7.449},4579:{lat:47.058,lng:7.442},4580:{lat:47.051,lng:7.436},4581:{lat:47.045,lng:7.429},4582:{lat:47.039,lng:7.422},4583:{lat:47.032,lng:7.416},4584:{lat:47.026,lng:7.409},4585:{lat:47.019,lng:7.402},4586:{lat:47.013,lng:7.395},4587:{lat:47.006,lng:7.388},4588:{lat:47.000,lng:7.381},4600:{lat:47.368,lng:7.904},4601:{lat:47.368,lng:7.904},4603:{lat:47.361,lng:7.896},4604:{lat:47.353,lng:7.892},4605:{lat:47.345,lng:7.895},4612:{lat:47.338,lng:7.896},4613:{lat:47.330,lng:7.896},4614:{lat:47.322,lng:7.895},4615:{lat:47.315,lng:7.894},4616:{lat:47.307,lng:7.893},4617:{lat:47.300,lng:7.891},4618:{lat:47.292,lng:7.890},4621:{lat:47.374,lng:7.913},4622:{lat:47.381,lng:7.920},4623:{lat:47.389,lng:7.925},4624:{lat:47.396,lng:7.931},4625:{lat:47.402,lng:7.939},4626:{lat:47.409,lng:7.945},4627:{lat:47.415,lng:7.952},4628:{lat:47.421,lng:7.958},4629:{lat:47.427,lng:7.964},4632:{lat:47.433,lng:7.971},4633:{lat:47.439,lng:7.977},4634:{lat:47.444,lng:7.983},4702:{lat:47.313,lng:7.862},4703:{lat:47.305,lng:7.853},4704:{lat:47.296,lng:7.851},4710:{lat:47.285,lng:7.862},4800:{lat:47.323,lng:7.992},4802:{lat:47.319,lng:7.978},4803:{lat:47.313,lng:7.965},4805:{lat:47.308,lng:7.953},4806:{lat:47.302,lng:7.940},4812:{lat:47.296,lng:7.927},4813:{lat:47.291,lng:7.916},4814:{lat:47.285,lng:7.905},4852:{lat:47.318,lng:8.014},4853:{lat:47.327,lng:8.021},4856:{lat:47.332,lng:8.030},4900:{lat:47.139,lng:7.946},4901:{lat:47.139,lng:7.946},4902:{lat:47.132,lng:7.952},4911:{lat:47.126,lng:7.957},4912:{lat:47.119,lng:7.962},4913:{lat:47.113,lng:7.967},4914:{lat:47.106,lng:7.972},4915:{lat:47.099,lng:7.977},4916:{lat:47.093,lng:7.982},4917:{lat:47.086,lng:7.987},4919:{lat:47.079,lng:7.992},4922:{lat:47.073,lng:7.997},4923:{lat:47.066,lng:8.001},4924:{lat:47.060,lng:8.006},4932:{lat:47.146,lng:7.934},4933:{lat:47.153,lng:7.923},4934:{lat:47.160,lng:7.912},4935:{lat:47.167,lng:7.901},4936:{lat:47.173,lng:7.890},4937:{lat:47.180,lng:7.879},4938:{lat:47.186,lng:7.869},4942:{lat:47.192,lng:7.858},4943:{lat:47.198,lng:7.847},4944:{lat:47.204,lng:7.836},4950:{lat:47.210,lng:7.826},4952:{lat:47.216,lng:7.815},4953:{lat:47.222,lng:7.804},4954:{lat:47.228,lng:7.793},4955:{lat:47.234,lng:7.782},
// Luzern Region
6002:{lat:47.048,lng:8.306},6003:{lat:47.048,lng:8.306},6004:{lat:47.053,lng:8.3},6005:{lat:47.036,lng:8.313},6006:{lat:47.058,lng:8.326},6010:{lat:47.038,lng:8.288},6012:{lat:47.031,lng:8.280},6013:{lat:47.024,lng:8.271},6014:{lat:47.017,lng:8.263},6015:{lat:47.010,lng:8.255},6016:{lat:47.003,lng:8.247},6017:{lat:46.996,lng:8.240},6018:{lat:46.989,lng:8.232},6019:{lat:46.982,lng:8.225},6020:{lat:47.072,lng:8.29},6021:{lat:47.07,lng:8.306},6022:{lat:47.064,lng:8.297},6023:{lat:47.083,lng:8.279},6024:{lat:47.076,lng:8.271},6025:{lat:47.069,lng:8.263},6026:{lat:47.062,lng:8.255},6027:{lat:47.055,lng:8.248},6028:{lat:47.048,lng:8.240},6030:{lat:47.056,lng:8.259},6032:{lat:47.087,lng:8.26},6033:{lat:47.101,lng:8.268},6034:{lat:47.094,lng:8.260},6035:{lat:47.087,lng:8.252},6036:{lat:47.080,lng:8.244},6037:{lat:47.073,lng:8.236},6038:{lat:47.066,lng:8.229},6039:{lat:47.059,lng:8.221},6042:{lat:47.055,lng:8.286},6043:{lat:47.048,lng:8.278},6044:{lat:47.041,lng:8.270},6045:{lat:47.034,lng:8.263},6046:{lat:47.027,lng:8.255},6047:{lat:47.020,lng:8.247},6048:{lat:47.013,lng:8.240},6049:{lat:47.006,lng:8.232},6052:{lat:47.06,lng:8.352},6053:{lat:47.053,lng:8.344},6055:{lat:47.046,lng:8.337},6056:{lat:47.039,lng:8.329},6057:{lat:47.032,lng:8.322},6060:{lat:46.982,lng:8.346},6061:{lat:46.975,lng:8.338},6062:{lat:46.968,lng:8.331},6063:{lat:46.961,lng:8.323},6064:{lat:46.954,lng:8.316},6065:{lat:46.947,lng:8.308},6066:{lat:46.940,lng:8.301},6067:{lat:46.933,lng:8.293},6068:{lat:46.926,lng:8.286},6072:{lat:46.974,lng:8.362},6073:{lat:46.981,lng:8.370},6074:{lat:46.989,lng:8.368},6075:{lat:46.996,lng:8.376},6076:{lat:47.003,lng:8.384},6078:{lat:47.010,lng:8.392},6080:{lat:46.968,lng:8.378},6082:{lat:46.961,lng:8.386},6083:{lat:46.954,lng:8.394},6084:{lat:46.947,lng:8.402},6085:{lat:46.940,lng:8.410},6086:{lat:46.933,lng:8.418},6102:{lat:47.078,lng:8.285},6103:{lat:47.085,lng:8.293},6104:{lat:47.092,lng:8.301},6105:{lat:47.099,lng:8.309},6106:{lat:47.106,lng:8.317},6107:{lat:47.113,lng:8.325},6108:{lat:47.120,lng:8.333},6110:{lat:47.072,lng:8.159},6112:{lat:47.079,lng:8.167},6113:{lat:47.086,lng:8.175},6114:{lat:47.093,lng:8.183},6122:{lat:47.102,lng:8.142},6123:{lat:47.109,lng:8.150},6125:{lat:47.116,lng:8.158},6126:{lat:47.123,lng:8.166},6130:{lat:47.126,lng:8.174},6132:{lat:47.133,lng:8.182},6133:{lat:47.140,lng:8.190},6142:{lat:47.147,lng:8.198},6143:{lat:47.154,lng:8.206},6144:{lat:47.161,lng:8.214},6145:{lat:47.168,lng:8.222},6146:{lat:47.175,lng:8.230},6147:{lat:47.182,lng:8.238},6148:{lat:47.189,lng:8.246},6152:{lat:47.196,lng:8.254},6153:{lat:47.203,lng:8.262},6154:{lat:47.210,lng:8.270},6156:{lat:47.217,lng:8.278},6162:{lat:47.224,lng:8.286},6163:{lat:47.231,lng:8.294},6166:{lat:47.238,lng:8.302},6167:{lat:47.245,lng:8.310},6170:{lat:47.252,lng:8.318},6173:{lat:47.259,lng:8.326},6174:{lat:47.266,lng:8.334},6182:{lat:47.273,lng:8.342},6192:{lat:47.280,lng:8.350},6196:{lat:47.287,lng:8.358},6197:{lat:47.294,lng:8.366},6203:{lat:47.108,lng:8.120},6204:{lat:47.115,lng:8.128},6205:{lat:47.122,lng:8.136},6206:{lat:47.102,lng:8.126},6207:{lat:47.109,lng:8.134},6208:{lat:47.116,lng:8.142},6210:{lat:47.123,lng:8.103},6211:{lat:47.130,lng:8.111},6212:{lat:47.137,lng:8.119},6213:{lat:47.144,lng:8.127},6214:{lat:47.151,lng:8.135},6215:{lat:47.158,lng:8.143},6216:{lat:47.165,lng:8.151},6217:{lat:47.172,lng:8.159},6218:{lat:47.179,lng:8.167},6221:{lat:47.186,lng:8.175},6222:{lat:47.193,lng:8.183},6231:{lat:47.200,lng:8.191},6232:{lat:47.207,lng:8.199},6233:{lat:47.214,lng:8.207},6234:{lat:47.221,lng:8.215},6235:{lat:47.228,lng:8.223},6236:{lat:47.235,lng:8.231},6242:{lat:47.242,lng:8.239},6243:{lat:47.249,lng:8.247},6244:{lat:47.256,lng:8.255},6245:{lat:47.263,lng:8.263},6246:{lat:47.270,lng:8.271},6247:{lat:47.277,lng:8.279},6248:{lat:47.284,lng:8.287},6252:{lat:47.291,lng:8.295},6253:{lat:47.298,lng:8.303},6260:{lat:47.305,lng:8.311},6262:{lat:47.312,lng:8.319},6263:{lat:47.319,lng:8.327},6264:{lat:47.326,lng:8.335},6265:{lat:47.333,lng:8.343},6274:{lat:47.340,lng:8.351},6275:{lat:47.347,lng:8.359},6276:{lat:47.354,lng:8.367},6277:{lat:47.361,lng:8.375},6280:{lat:47.185,lng:8.232},6281:{lat:47.192,lng:8.240},6283:{lat:47.199,lng:8.248},6284:{lat:47.206,lng:8.256},6285:{lat:47.213,lng:8.264},6286:{lat:47.220,lng:8.272},6287:{lat:47.227,lng:8.280},6288:{lat:47.234,lng:8.288},6289:{lat:47.241,lng:8.296},6294:{lat:47.248,lng:8.304},6295:{lat:47.255,lng:8.312},6300:{lat:47.178,lng:8.478},6301:{lat:47.185,lng:8.486},6302:{lat:47.192,lng:8.494},6303:{lat:47.199,lng:8.502},6304:{lat:47.206,lng:8.510},6312:{lat:47.213,lng:8.518},6313:{lat:47.154,lng:8.512},6314:{lat:47.161,lng:8.520},6315:{lat:47.124,lng:8.527},6316:{lat:47.131,lng:8.535},6317:{lat:47.138,lng:8.543},6318:{lat:47.145,lng:8.551},6319:{lat:47.152,lng:8.559},6322:{lat:47.159,lng:8.567},6323:{lat:47.166,lng:8.575},6331:{lat:47.153,lng:8.546},6332:{lat:47.139,lng:8.543},6333:{lat:47.146,lng:8.551},6340:{lat:47.173,lng:8.559},6341:{lat:47.180,lng:8.567},6343:{lat:47.187,lng:8.575},6344:{lat:47.194,lng:8.583},6345:{lat:47.201,lng:8.591},6346:{lat:47.208,lng:8.599},6353:{lat:47.215,lng:8.607},6354:{lat:47.222,lng:8.615},6356:{lat:47.229,lng:8.623},6362:{lat:46.983,lng:8.467},6363:{lat:46.990,lng:8.475},6365:{lat:46.997,lng:8.483},6370:{lat:46.960,lng:8.444},6371:{lat:46.967,lng:8.452},6372:{lat:46.974,lng:8.460},6373:{lat:46.981,lng:8.468},6374:{lat:46.988,lng:8.476},6375:{lat:46.995,lng:8.484},6376:{lat:47.002,lng:8.492},6377:{lat:47.009,lng:8.500},6382:{lat:47.016,lng:8.508},6383:{lat:47.023,lng:8.516},6386:{lat:47.030,lng:8.524},6387:{lat:47.037,lng:8.532},6388:{lat:47.044,lng:8.540},6390:{lat:46.971,lng:8.536},6391:{lat:46.978,lng:8.544},6402:{lat:47.022,lng:8.552},6403:{lat:47.029,lng:8.560},6404:{lat:47.036,lng:8.568},6405:{lat:47.043,lng:8.576},6406:{lat:47.050,lng:8.584},6410:{lat:47.002,lng:8.5},6411:{lat:47.009,lng:8.508},6412:{lat:47.016,lng:8.516},6413:{lat:47.023,lng:8.524},6414:{lat:47.030,lng:8.532},6415:{lat:47.037,lng:8.540},6416:{lat:47.044,lng:8.548},6417:{lat:47.051,lng:8.556},6418:{lat:47.058,lng:8.564},6422:{lat:47.065,lng:8.572},6423:{lat:47.072,lng:8.580},6424:{lat:47.079,lng:8.588},6430:{lat:46.998,lng:8.648},6431:{lat:47.005,lng:8.656},6432:{lat:47.012,lng:8.664},6433:{lat:47.019,lng:8.672},6434:{lat:47.026,lng:8.680},6436:{lat:47.033,lng:8.688},6438:{lat:46.972,lng:8.574},6439:{lat:46.979,lng:8.582},6440:{lat:46.996,lng:8.65},6441:{lat:47.003,lng:8.658},6442:{lat:47.010,lng:8.666},6443:{lat:47.017,lng:8.674},6452:{lat:46.952,lng:8.622},6453:{lat:46.959,lng:8.630},6454:{lat:46.966,lng:8.638},6455:{lat:46.973,lng:8.646},6460:{lat:46.979,lng:8.490},6461:{lat:46.986,lng:8.498},6462:{lat:46.993,lng:8.506},6463:{lat:47.000,lng:8.514},6464:{lat:47.007,lng:8.522},6465:{lat:47.014,lng:8.530},6466:{lat:47.021,lng:8.538},6467:{lat:47.028,lng:8.546},6468:{lat:47.035,lng:8.554},6469:{lat:47.042,lng:8.562},6472:{lat:46.940,lng:8.470},6473:{lat:46.947,lng:8.478},6474:{lat:46.954,lng:8.486},6475:{lat:46.961,lng:8.494},6476:{lat:46.968,lng:8.502},6482:{lat:46.749,lng:8.623},6484:{lat:46.756,lng:8.631},6485:{lat:46.763,lng:8.639},6486:{lat:46.770,lng:8.647},6487:{lat:46.777,lng:8.655},6488:{lat:46.784,lng:8.663},6490:{lat:46.873,lng:8.590},6491:{lat:46.880,lng:8.598},6493:{lat:46.887,lng:8.606},6494:{lat:46.894,lng:8.614},6500:{lat:46.317,lng:9.002},6501:{lat:46.324,lng:9.010},6503:{lat:46.331,lng:9.018},6512:{lat:46.338,lng:9.026},6513:{lat:46.345,lng:9.034},6514:{lat:46.352,lng:9.042},6515:{lat:46.359,lng:9.050},6516:{lat:46.366,lng:9.058},6517:{lat:46.373,lng:9.066},6518:{lat:46.380,lng:9.074},6523:{lat:46.387,lng:9.082},6524:{lat:46.394,lng:9.090},6525:{lat:46.401,lng:9.098},6526:{lat:46.408,lng:9.106},6527:{lat:46.415,lng:9.114},6528:{lat:46.422,lng:9.122},6532:{lat:46.429,lng:9.130},6533:{lat:46.436,lng:9.138},6534:{lat:46.443,lng:9.146},
// Zürich Region - COMPLETE
8001:{lat:47.377,lng:8.542},8002:{lat:47.370,lng:8.536},8003:{lat:47.372,lng:8.53},8004:{lat:47.375,lng:8.525},8005:{lat:47.386,lng:8.525},8006:{lat:47.384,lng:8.542},8008:{lat:47.365,lng:8.561},8032:{lat:47.360,lng:8.556},8037:{lat:47.391,lng:8.516},8038:{lat:47.351,lng:8.534},8041:{lat:47.340,lng:8.536},8044:{lat:47.353,lng:8.568},8045:{lat:47.366,lng:8.502},8046:{lat:47.407,lng:8.499},8047:{lat:47.375,lng:8.491},8048:{lat:47.391,lng:8.489},8049:{lat:47.405,lng:8.494},8050:{lat:47.409,lng:8.544},8051:{lat:47.405,lng:8.554},8052:{lat:47.415,lng:8.541},8053:{lat:47.361,lng:8.581},8055:{lat:47.374,lng:8.512},8057:{lat:47.401,lng:8.549},8063:{lat:47.365,lng:8.516},8064:{lat:47.381,lng:8.498},8091:{lat:47.376,lng:8.549},8092:{lat:47.408,lng:8.508},8093:{lat:47.408,lng:8.508},
// Zürich Umland
8100:{lat:47.429,lng:8.477},8101:{lat:47.435,lng:8.485},8102:{lat:47.427,lng:8.468},8103:{lat:47.420,lng:8.462},8104:{lat:47.437,lng:8.457},8105:{lat:47.448,lng:8.446},8106:{lat:47.455,lng:8.452},8107:{lat:47.462,lng:8.459},8108:{lat:47.469,lng:8.465},8112:{lat:47.444,lng:8.436},8113:{lat:47.436,lng:8.430},8114:{lat:47.429,lng:8.424},8115:{lat:47.421,lng:8.417},8116:{lat:47.413,lng:8.411},8117:{lat:47.405,lng:8.405},8118:{lat:47.397,lng:8.399},8121:{lat:47.390,lng:8.393},8122:{lat:47.382,lng:8.387},8123:{lat:47.374,lng:8.381},8124:{lat:47.366,lng:8.375},8125:{lat:47.328,lng:8.605},8126:{lat:47.336,lng:8.611},8127:{lat:47.344,lng:8.617},8132:{lat:47.352,lng:8.623},8133:{lat:47.344,lng:8.605},8134:{lat:47.331,lng:8.523},8135:{lat:47.339,lng:8.530},8136:{lat:47.347,lng:8.536},8142:{lat:47.355,lng:8.542},8143:{lat:47.348,lng:8.519},8152:{lat:47.447,lng:8.507},8153:{lat:47.452,lng:8.513},8154:{lat:47.460,lng:8.518},8155:{lat:47.466,lng:8.525},8156:{lat:47.473,lng:8.532},8157:{lat:47.479,lng:8.539},8158:{lat:47.481,lng:8.505},8162:{lat:47.477,lng:8.471},8163:{lat:47.484,lng:8.478},8164:{lat:47.491,lng:8.484},8165:{lat:47.499,lng:8.490},8166:{lat:47.505,lng:8.496},8172:{lat:47.511,lng:8.503},8173:{lat:47.517,lng:8.508},8174:{lat:47.524,lng:8.515},8175:{lat:47.530,lng:8.521},8176:{lat:47.537,lng:8.528},8180:{lat:47.485,lng:8.461},8181:{lat:47.491,lng:8.468},8182:{lat:47.498,lng:8.474},8183:{lat:47.504,lng:8.481},8184:{lat:47.487,lng:8.496},8185:{lat:47.494,lng:8.503},8186:{lat:47.500,lng:8.509},8187:{lat:47.507,lng:8.516},8188:{lat:47.513,lng:8.522},8192:{lat:47.499,lng:8.507},8193:{lat:47.506,lng:8.513},8194:{lat:47.513,lng:8.520},8195:{lat:47.519,lng:8.527},8196:{lat:47.526,lng:8.533},8197:{lat:47.532,lng:8.540},8200:{lat:47.699,lng:8.632},8201:{lat:47.705,lng:8.638},8202:{lat:47.692,lng:8.626},8203:{lat:47.685,lng:8.620},8204:{lat:47.679,lng:8.615},8205:{lat:47.672,lng:8.609},8207:{lat:47.665,lng:8.603},8208:{lat:47.658,lng:8.597},8212:{lat:47.651,lng:8.591},8213:{lat:47.644,lng:8.586},8214:{lat:47.637,lng:8.580},8215:{lat:47.631,lng:8.574},8216:{lat:47.624,lng:8.568},8217:{lat:47.617,lng:8.562},8218:{lat:47.610,lng:8.556},8219:{lat:47.604,lng:8.551},8222:{lat:47.711,lng:8.643},8223:{lat:47.718,lng:8.650},8224:{lat:47.725,lng:8.656},8225:{lat:47.731,lng:8.662},8226:{lat:47.738,lng:8.668},8228:{lat:47.744,lng:8.675},8232:{lat:47.750,lng:8.681},8233:{lat:47.757,lng:8.687},8234:{lat:47.763,lng:8.693},8235:{lat:47.770,lng:8.699},8236:{lat:47.776,lng:8.705},8238:{lat:47.783,lng:8.711},8239:{lat:47.789,lng:8.718},8240:{lat:47.795,lng:8.724},8241:{lat:47.801,lng:8.730},8242:{lat:47.808,lng:8.736},8243:{lat:47.814,lng:8.742},8245:{lat:47.820,lng:8.748},8246:{lat:47.826,lng:8.754},8247:{lat:47.833,lng:8.760},8248:{lat:47.839,lng:8.766},8249:{lat:47.845,lng:8.773},8252:{lat:47.680,lng:8.632},8253:{lat:47.673,lng:8.626},8254:{lat:47.666,lng:8.620},8255:{lat:47.659,lng:8.614},8256:{lat:47.652,lng:8.608},8257:{lat:47.645,lng:8.602},8258:{lat:47.638,lng:8.597},8259:{lat:47.631,lng:8.591},8260:{lat:47.625,lng:8.585},8261:{lat:47.618,lng:8.579},8262:{lat:47.611,lng:8.573},8263:{lat:47.605,lng:8.567},8264:{lat:47.598,lng:8.561},8265:{lat:47.591,lng:8.556},8266:{lat:47.585,lng:8.550},8267:{lat:47.578,lng:8.544},8268:{lat:47.571,lng:8.538},8269:{lat:47.565,lng:8.532},8272:{lat:47.559,lng:8.526},8273:{lat:47.552,lng:8.520},8274:{lat:47.546,lng:8.514},8280:{lat:47.539,lng:8.509},8302:{lat:47.447,lng:8.521},8303:{lat:47.455,lng:8.527},8304:{lat:47.463,lng:8.533},8305:{lat:47.471,lng:8.539},8306:{lat:47.478,lng:8.546},8307:{lat:47.486,lng:8.552},8308:{lat:47.493,lng:8.558},8309:{lat:47.500,lng:8.565},8310:{lat:47.448,lng:8.531},8311:{lat:47.456,lng:8.537},8312:{lat:47.463,lng:8.543},8315:{lat:47.471,lng:8.550},8317:{lat:47.478,lng:8.556},8320:{lat:47.485,lng:8.562},8322:{lat:47.493,lng:8.568},8330:{lat:47.461,lng:8.540},8331:{lat:47.468,lng:8.547},8332:{lat:47.475,lng:8.553},8335:{lat:47.483,lng:8.559},8340:{lat:47.474,lng:8.575},8342:{lat:47.482,lng:8.582},8344:{lat:47.489,lng:8.588},8345:{lat:47.497,lng:8.594},8352:{lat:47.504,lng:8.600},8353:{lat:47.512,lng:8.607},8354:{lat:47.519,lng:8.613},8355:{lat:47.527,lng:8.619},8356:{lat:47.534,lng:8.625},8357:{lat:47.542,lng:8.632},8360:{lat:47.518,lng:8.631},8362:{lat:47.526,lng:8.638},8363:{lat:47.533,lng:8.644},8370:{lat:47.541,lng:8.650},8371:{lat:47.548,lng:8.656},8372:{lat:47.556,lng:8.662},8374:{lat:47.563,lng:8.669},8376:{lat:47.571,lng:8.675},8400:{lat:47.501,lng:8.724},8401:{lat:47.494,lng:8.724},8402:{lat:47.504,lng:8.731},8403:{lat:47.497,lng:8.731},8404:{lat:47.490,lng:8.731},8405:{lat:47.484,lng:8.738},8406:{lat:47.477,lng:8.744},8407:{lat:47.470,lng:8.750},8408:{lat:47.463,lng:8.757},8409:{lat:47.457,lng:8.763},8412:{lat:47.450,lng:8.770},8413:{lat:47.443,lng:8.776},8414:{lat:47.436,lng:8.782},8415:{lat:47.429,lng:8.789},8416:{lat:47.423,lng:8.795},8418:{lat:47.416,lng:8.801},8421:{lat:47.516,lng:8.731},8422:{lat:47.523,lng:8.738},8424:{lat:47.530,lng:8.744},8425:{lat:47.537,lng:8.750},8426:{lat:47.543,lng:8.757},8427:{lat:47.550,lng:8.763},8428:{lat:47.557,lng:8.769},8442:{lat:47.542,lng:8.751},8444:{lat:47.535,lng:8.745},8447:{lat:47.529,lng:8.739},8450:{lat:47.522,lng:8.732},8451:{lat:47.528,lng:8.726},8452:{lat:47.535,lng:8.720},8453:{lat:47.541,lng:8.714},8454:{lat:47.548,lng:8.707},8455:{lat:47.555,lng:8.701},8457:{lat:47.561,lng:8.695},8458:{lat:47.568,lng:8.689},8459:{lat:47.574,lng:8.682},8460:{lat:47.581,lng:8.676},8461:{lat:47.587,lng:8.670},8462:{lat:47.594,lng:8.664},8463:{lat:47.600,lng:8.657},8464:{lat:47.607,lng:8.651},8465:{lat:47.613,lng:8.645},8466:{lat:47.620,lng:8.639},8467:{lat:47.627,lng:8.632},8468:{lat:47.633,lng:8.626},8471:{lat:47.640,lng:8.620},8472:{lat:47.646,lng:8.614},8474:{lat:47.653,lng:8.607},8475:{lat:47.660,lng:8.601},8476:{lat:47.666,lng:8.595},8477:{lat:47.673,lng:8.589},8478:{lat:47.679,lng:8.582},8479:{lat:47.686,lng:8.576},8482:{lat:47.693,lng:8.570},8483:{lat:47.699,lng:8.564},8484:{lat:47.706,lng:8.557},8486:{lat:47.712,lng:8.551},8487:{lat:47.719,lng:8.545},8488:{lat:47.726,lng:8.539},8489:{lat:47.732,lng:8.532},8492:{lat:47.739,lng:8.526},8493:{lat:47.745,lng:8.520},8494:{lat:47.752,lng:8.513},8495:{lat:47.758,lng:8.507},8496:{lat:47.765,lng:8.501},8497:{lat:47.772,lng:8.494},8498:{lat:47.778,lng:8.488},8499:{lat:47.785,lng:8.482},8500:{lat:47.629,lng:8.899},8501:{lat:47.622,lng:8.892},8505:{lat:47.635,lng:8.906},8506:{lat:47.641,lng:8.912},8507:{lat:47.647,lng:8.919},8508:{lat:47.654,lng:8.925},8512:{lat:47.660,lng:8.931},8513:{lat:47.666,lng:8.938},8514:{lat:47.673,lng:8.944},8515:{lat:47.679,lng:8.950},8536:{lat:47.641,lng:8.981},8537:{lat:47.648,lng:8.987},8546:{lat:47.634,lng:8.968},8547:{lat:47.627,lng:8.962},8548:{lat:47.620,lng:8.956},8552:{lat:47.612,lng:8.950},8553:{lat:47.606,lng:8.944},8554:{lat:47.599,lng:8.937},8555:{lat:47.592,lng:8.931},8556:{lat:47.585,lng:8.925},8558:{lat:47.578,lng:8.918},8560:{lat:47.571,lng:8.912},8561:{lat:47.565,lng:8.906},8564:{lat:47.558,lng:8.900},8565:{lat:47.551,lng:8.893},8566:{lat:47.544,lng:8.887},8570:{lat:47.538,lng:8.881},8572:{lat:47.531,lng:8.875},8573:{lat:47.524,lng:8.868},8574:{lat:47.517,lng:8.862},8575:{lat:47.511,lng:8.856},8576:{lat:47.504,lng:8.849},8577:{lat:47.497,lng:8.843},8578:{lat:47.490,lng:8.837},8580:{lat:47.484,lng:8.831},8581:{lat:47.477,lng:8.824},8582:{lat:47.470,lng:8.818},8583:{lat:47.463,lng:8.812},8584:{lat:47.456,lng:8.805},8585:{lat:47.450,lng:8.799},8586:{lat:47.443,lng:8.793},8587:{lat:47.436,lng:8.787},8588:{lat:47.429,lng:8.780},8589:{lat:47.422,lng:8.774},8590:{lat:47.547,lng:8.919},8592:{lat:47.541,lng:8.913},8593:{lat:47.534,lng:8.907},8594:{lat:47.527,lng:8.900},8595:{lat:47.520,lng:8.894},8596:{lat:47.513,lng:8.888},8597:{lat:47.507,lng:8.882},8598:{lat:47.500,lng:8.875},8599:{lat:47.493,lng:8.869},8600:{lat:47.356,lng:8.671},8601:{lat:47.363,lng:8.678},8602:{lat:47.370,lng:8.684},8603:{lat:47.377,lng:8.690},8604:{lat:47.384,lng:8.697},8605:{lat:47.391,lng:8.703},8606:{lat:47.341,lng:8.719},8607:{lat:47.347,lng:8.726},8608:{lat:47.354,lng:8.732},8610:{lat:47.342,lng:8.722},8611:{lat:47.349,lng:8.729},8612:{lat:47.356,lng:8.735},8613:{lat:47.363,lng:8.741},8614:{lat:47.370,lng:8.748},8615:{lat:47.377,lng:8.754},8616:{lat:47.383,lng:8.760},8617:{lat:47.390,lng:8.766},8618:{lat:47.397,lng:8.773},8620:{lat:47.357,lng:8.741},8621:{lat:47.364,lng:8.748},8622:{lat:47.371,lng:8.754},8623:{lat:47.378,lng:8.761},8624:{lat:47.385,lng:8.767},8625:{lat:47.392,lng:8.773},8626:{lat:47.399,lng:8.780},8627:{lat:47.406,lng:8.786},8628:{lat:47.413,lng:8.792},8630:{lat:47.413,lng:8.798},8632:{lat:47.420,lng:8.805},8633:{lat:47.427,lng:8.811},8634:{lat:47.434,lng:8.817},8635:{lat:47.440,lng:8.824},8636:{lat:47.447,lng:8.830},8637:{lat:47.454,lng:8.836},8638:{lat:47.461,lng:8.843},8639:{lat:47.468,lng:8.849},8640:{lat:47.329,lng:8.798},8641:{lat:47.336,lng:8.804},8642:{lat:47.343,lng:8.810},8644:{lat:47.350,lng:8.817},8645:{lat:47.357,lng:8.823},8646:{lat:47.363,lng:8.829},8700:{lat:47.356,lng:8.723},8702:{lat:47.331,lng:8.714},8703:{lat:47.324,lng:8.708},8704:{lat:47.317,lng:8.702},8706:{lat:47.309,lng:8.696},8707:{lat:47.302,lng:8.689},8708:{lat:47.296,lng:8.683},8712:{lat:47.289,lng:8.678},8713:{lat:47.282,lng:8.672},8714:{lat:47.275,lng:8.666},8715:{lat:47.268,lng:8.660},8716:{lat:47.261,lng:8.654},8717:{lat:47.254,lng:8.648},8718:{lat:47.247,lng:8.642},8723:{lat:47.241,lng:8.636},8724:{lat:47.234,lng:8.630},8725:{lat:47.227,lng:8.624},8726:{lat:47.220,lng:8.617},8727:{lat:47.213,lng:8.611},8730:{lat:47.207,lng:8.605},8732:{lat:47.200,lng:8.599},8733:{lat:47.193,lng:8.593},8734:{lat:47.186,lng:8.587},8735:{lat:47.179,lng:8.581},8737:{lat:47.172,lng:8.575},8738:{lat:47.165,lng:8.568},8739:{lat:47.158,lng:8.562},8800:{lat:47.298,lng:8.717},8801:{lat:47.291,lng:8.710},8802:{lat:47.284,lng:8.704},8803:{lat:47.277,lng:8.698},8804:{lat:47.271,lng:8.693},8805:{lat:47.264,lng:8.687},8806:{lat:47.207,lng:8.712},8807:{lat:47.213,lng:8.718},8808:{lat:47.219,lng:8.725},8810:{lat:47.287,lng:8.673},8811:{lat:47.280,lng:8.667},8812:{lat:47.273,lng:8.661},8813:{lat:47.267,lng:8.655},8815:{lat:47.260,lng:8.649},8816:{lat:47.253,lng:8.643},8820:{lat:47.246,lng:8.637},8824:{lat:47.239,lng:8.631},8825:{lat:47.232,lng:8.625},8832:{lat:47.226,lng:8.619},8833:{lat:47.219,lng:8.613},8834:{lat:47.212,lng:8.607},8835:{lat:47.205,lng:8.601},8836:{lat:47.199,lng:8.595},8840:{lat:47.192,lng:8.589},8841:{lat:47.185,lng:8.582},8842:{lat:47.178,lng:8.576},8843:{lat:47.171,lng:8.570},8844:{lat:47.164,lng:8.564},8845:{lat:47.158,lng:8.558},8847:{lat:47.151,lng:8.551},8848:{lat:47.144,lng:8.545},8849:{lat:47.137,lng:8.539},8852:{lat:47.131,lng:8.533},8853:{lat:47.124,lng:8.527},8854:{lat:47.117,lng:8.521},8855:{lat:47.110,lng:8.515},8856:{lat:47.104,lng:8.509},8857:{lat:47.097,lng:8.502},8858:{lat:47.090,lng:8.496},8862:{lat:47.083,lng:8.490},8863:{lat:47.076,lng:8.484},8864:{lat:47.070,lng:8.478},8865:{lat:47.063,lng:8.471},8866:{lat:47.056,lng:8.465},8867:{lat:47.049,lng:8.459},8868:{lat:47.043,lng:8.453},8872:{lat:47.036,lng:8.447},8873:{lat:47.029,lng:8.441},8874:{lat:47.022,lng:8.434},8875:{lat:47.015,lng:8.428},8876:{lat:47.008,lng:8.422},8877:{lat:47.001,lng:8.416},8878:{lat:46.994,lng:8.409},8880:{lat:46.988,lng:8.403},8881:{lat:46.981,lng:8.397},8882:{lat:46.974,lng:8.391},8883:{lat:46.967,lng:8.385},8884:{lat:46.960,lng:8.378},8885:{lat:46.953,lng:8.372},8886:{lat:46.946,lng:8.366},8887:{lat:46.939,lng:8.360},8888:{lat:46.932,lng:8.353},8889:{lat:46.925,lng:8.347},8890:{lat:46.919,lng:8.341},8892:{lat:46.912,lng:8.335},8893:{lat:46.905,lng:8.329},8894:{lat:46.898,lng:8.322},8895:{lat:46.891,lng:8.316},8896:{lat:46.884,lng:8.310},8897:{lat:46.877,lng:8.304},8898:{lat:46.870,lng:8.297},8903:{lat:47.323,lng:8.495},8904:{lat:47.316,lng:8.489},8905:{lat:47.309,lng:8.483},8906:{lat:47.302,lng:8.477},8907:{lat:47.295,lng:8.471},8908:{lat:47.288,lng:8.465},8909:{lat:47.281,lng:8.459},8910:{lat:47.275,lng:8.453},8911:{lat:47.268,lng:8.447},8912:{lat:47.261,lng:8.441},8913:{lat:47.254,lng:8.434},8914:{lat:47.247,lng:8.428},8915:{lat:47.240,lng:8.422},8916:{lat:47.234,lng:8.416},8917:{lat:47.227,lng:8.410},8918:{lat:47.220,lng:8.404},8919:{lat:47.213,lng:8.397},8925:{lat:47.330,lng:8.488},8926:{lat:47.323,lng:8.481},8932:{lat:47.330,lng:8.481},8933:{lat:47.337,lng:8.487},8934:{lat:47.344,lng:8.494},8942:{lat:47.326,lng:8.503},8943:{lat:47.319,lng:8.496},8944:{lat:47.312,lng:8.490},8951:{lat:47.348,lng:8.500},8952:{lat:47.355,lng:8.507},8953:{lat:47.342,lng:8.463},8954:{lat:47.349,lng:8.470},8955:{lat:47.356,lng:8.476},8956:{lat:47.363,lng:8.483},8957:{lat:47.370,lng:8.489},8962:{lat:47.335,lng:8.456},8963:{lat:47.342,lng:8.462},8964:{lat:47.349,lng:8.469},8965:{lat:47.356,lng:8.475},8966:{lat:47.363,lng:8.482},8967:{lat:47.370,lng:8.488},
// St. Gallen, Graubünden etc.
9000:{lat:47.425,lng:9.377},9001:{lat:47.425,lng:9.377},9006:{lat:47.418,lng:9.370},9007:{lat:47.411,lng:9.363},9008:{lat:47.404,lng:9.357},9009:{lat:47.396,lng:9.350},9010:{lat:47.389,lng:9.344},9011:{lat:47.382,lng:9.337},9012:{lat:47.375,lng:9.331},9014:{lat:47.431,lng:9.384},9015:{lat:47.438,lng:9.391},9016:{lat:47.444,lng:9.397},9020:{lat:47.451,lng:9.404},9021:{lat:47.458,lng:9.411},9022:{lat:47.464,lng:9.417},9023:{lat:47.471,lng:9.424},9024:{lat:47.478,lng:9.430},9026:{lat:47.485,lng:9.437},9027:{lat:47.491,lng:9.443},9028:{lat:47.498,lng:9.450},9029:{lat:47.505,lng:9.456},9030:{lat:47.418,lng:9.358},9032:{lat:47.411,lng:9.351},9033:{lat:47.404,lng:9.344},9034:{lat:47.397,lng:9.338},9036:{lat:47.390,lng:9.331},9037:{lat:47.384,lng:9.325},9038:{lat:47.377,lng:9.319},9042:{lat:47.370,lng:9.313},9043:{lat:47.363,lng:9.307},9044:{lat:47.356,lng:9.301},9052:{lat:47.350,lng:9.295},9053:{lat:47.343,lng:9.289},9054:{lat:47.336,lng:9.283},9055:{lat:47.329,lng:9.277},9056:{lat:47.322,lng:9.271},9057:{lat:47.315,lng:9.265},9058:{lat:47.308,lng:9.259},9062:{lat:47.302,lng:9.253},9063:{lat:47.295,lng:9.247},9064:{lat:47.288,lng:9.241},9100:{lat:47.395,lng:9.290},9101:{lat:47.388,lng:9.284},9102:{lat:47.381,lng:9.278},9103:{lat:47.374,lng:9.272},9104:{lat:47.367,lng:9.265},9105:{lat:47.360,lng:9.259},9107:{lat:47.353,lng:9.253},9108:{lat:47.347,lng:9.247},9112:{lat:47.340,lng:9.241},9113:{lat:47.333,lng:9.235},9114:{lat:47.326,lng:9.229},9200:{lat:47.551,lng:9.043},9201:{lat:47.558,lng:9.049},9202:{lat:47.565,lng:9.056},9203:{lat:47.572,lng:9.062},9204:{lat:47.579,lng:9.069},9205:{lat:47.585,lng:9.075},9212:{lat:47.592,lng:9.082},9213:{lat:47.599,lng:9.088},9214:{lat:47.606,lng:9.095},9215:{lat:47.612,lng:9.101},9216:{lat:47.619,lng:9.107}};
const CFB={luzern:{lat:47.05,lng:8.309},zürich:{lat:47.377,lng:8.542},bern:{lat:46.948,lng:7.447},basel:{lat:47.557,lng:7.593},winterthur:{lat:47.501,lng:8.724},olten:{lat:47.352,lng:7.904},zug:{lat:47.166,lng:8.516},emmen:{lat:47.087,lng:8.26},kriens:{lat:47.038,lng:8.288},sursee:{lat:47.174,lng:8.114}};
const DGF={Abdichtungen:{lat:47.352,lng:7.904},'Interbohr AG':{lat:47.16,lng:8.45},'Anliker Spezialitäten AG':{lat:47.376,lng:8.541},'Niederlassung Basel':{lat:47.557,lng:7.593},'Niederlassung Winterthur':{lat:47.501,lng:8.724}};
// ═══ STATE ═══
let map,cluster,markers={};
let data=[],plans=[],tlog=[],auditors=['Alain Groelly','René Rottenberger','Niklaus Meier','Matthias Knotz'],ferien=[],personAudits=[],ferienWunsch=[],rapporte=[];
let selId=null,curTab='all',editId=null,planMode=false,planned=new Set();
let curView='map',kwOff=0,popIdx=null,popMode='site',popPersonId=null,qaId=null,statFilters=new Set(),mergeFiles=[];
// ═══ HELPERS ═══
// aC defined above as function with color picker support
const dC=d=>{if(!d)return'#6B7280';return DC[d.split(' + ')[0]]||'#6B7280';};
const mapSN=sn=>{
  const t=sn.trim();
  // Check for Werkhof sheet first (exact match on number prefix)
  if(/^12\s*WH/i.test(t))return'Werkhöfe';
  // Check for GU sheet: match full word "Generalunternehmung" OR standalone "GU" token
  // (not as substring of unrelated words)
  const tUpper=t.toUpperCase();
  if(tUpper.includes('GENERALUNTERNEHM')||/(^|[^A-Z])GU([^A-Z]|$)/.test(tUpper))return'Generalunternehmung';
  const u=t.toUpperCase();
  for(const[k,v]of Object.entries(DEPT_MAP)){
    if(k==='GU')continue; // handled above to avoid false substring matches
    if(u.includes(k.toUpperCase()))return v;
  }
  return t;
};
const normA=a=>a.toLowerCase().replace(/[\s\.,\-\/]+/g,'');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
// Parse date string as LOCAL time (avoids UTC timezone shift)
function parseDate(ds){if(!ds)return new Date();const[y,m,d]=ds.split('-').map(Number);return new Date(y,m-1,d);}
function fd(d){if(!d)return'—';const dd=parseDate(d);return dd.toLocaleDateString('de-CH');}
// Wochen: Innerhalb der App sind KW-Nummern fortlaufend, bezogen auf das aktuelle ISO-Jahr –
// 53 bzw. 54 bedeutet KW 1 bzw. 2 des nächsten Jahres, 0 die letzte KW des Vorjahres. kwToDate rechnet
// das automatisch richtig um. Für die Anzeige: kwNum (echte KW), kwYear (Jahr), kwLabel.
function isoYear(ds){const d=parseDate(ds);const thu=new Date(d);thu.setDate(d.getDate()+(4-(d.getDay()||7)));return thu.getFullYear();}
function curIsoYear(){return isoYear(today());}
function kwNum(kw){return dateToKW(kwToDate(kw));}
function kwYear(kw){return isoYear(kwToDate(kw));}
function kwIdx(ds){return Math.round((parseDate(kwToDate(dateToKW(ds),isoYear(ds)))-parseDate(kwToDate(1)))/604800000)+1;}
function kwLabel(kw,withYear){const y=kwYear(kw);return'KW '+kwNum(kw)+(withYear||y!==curIsoYear()?' / '+y:'');}
// Eingetippte KW (1–53) → fortlaufend: liegt sie deutlich vor der aktuellen KW, ist das nächste Jahr gemeint
function kwFromInput(n){n=+n;if(!n)return 0;const cur=dateToKW(today());return n<cur-8?n+dateToKW(curIsoYear()+'-12-28'):n;}
function kwToDate(kw,yr=curIsoYear()){
  const j=new Date(yr,0,4);
  const sw=new Date(j.getTime()-((j.getDay()||7)-1)*86400000);
  const d=new Date(sw.getTime()+(kw-1)*7*86400000);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function dateToKW(ds){
  const d=parseDate(ds);
  // ISO week: Thursday of this week determines the year
  const thu=new Date(d);thu.setDate(d.getDate()+(4-((d.getDay()||7))));
  const jan1=new Date(thu.getFullYear(),0,1);
  return Math.ceil(((thu-jan1)/86400000+1)/7);
}
function geocode(addr,dept){
  // PLZ-based: minimal random offset (0.001° ~100m) – just so markers don't overlap
  if(addr){const m=addr.match(/\b(\d{4})\b/);if(m&&PLZ[+m[1]]){const g=PLZ[+m[1]];return{lat:g.lat+(Math.random()-.5)*.001,lng:g.lng+(Math.random()-.5)*.001};}
  const al=addr.toLowerCase();for(const[c2,g]of Object.entries(CFB)){if(al.includes(c2))return{lat:g.lat+(Math.random()-.5)*.002,lng:g.lng+(Math.random()-.5)*.002};}}
  if(dept&&DGF[dept])return{lat:DGF[dept].lat+(Math.random()-.5)*.01,lng:DGF[dept].lng+(Math.random()-.5)*.01};
  return null;
}
const hasP=e=>{
  const tod=today();
  const curKWStart=kwToDate(dateToKW(tod));
  return plans.some(p=>p.bsId==e.id&&(p.date>=tod||p.date>=curKWStart));
};
const onVac=(aud,dt)=>ferien.some(f=>f.auditor===aud&&dt>=f.von&&dt<=f.bis);
// ═══ STATUS ═══
function hasBeratPlan(e){
  return beratPlan.some(p=>p.bsId===e.id&&p.date>=today());
}
// now (optional): Zeitpunkt in ms, an dem die Ampel gelten soll (Standard: jetzt). Tourguide nutzt den Audit-Tag.
function status(e,now){
  if(!e.active)return'inactive';
  if(e.noAudit)return'noaudit';   // läuft, wird aber nicht auditiert (Sicherheit nicht bei uns)
  if(e.paused)return'paused';
  if(hasP(e))return'planned';
  if(hasBeratPlan(e))return'beratung';
  if(!e.lastAudit&&!e.resumeFrom&&!linkRef(e)){
    // Werkhöfe sind nie «neu» (Rhythmus dort weniger wichtig): ohne Audit nur über das Erfassungsdatum fällig
    const wh=e.type==='werkhof';
    if(!e.createdAt)return wh?'ok':'new';
    const dn=dl(e,now);
    if(dn<-dueOverDays(e))return'overdue';
    if(dn<=0)return'due';
    if(wh&&dn<=dueSoonDays(e))return'soon';
    return wh?'ok':'new';
  }
  const d=dl(e,now);
  if(d<-dueOverDays(e))return'overdue';
  if(d<=0)return'due';
  if(d<=dueSoonDays(e))return'soon';
  return'ok';
}
// Ampel-Fristen im Verhältnis zum Rhythmus (z.B. 35 %), höchstens due_soon_days / due_overdue_days Tage:
// kurze Rhythmen (1–3 Wochen) werden früher gelb/rot, ab 4 Wochen bleibt es bei den festen Tagen.
function dueSoonDays(e){return Math.min(S('due_soon_days'),Math.round((+e.rhythm||28)*S('due_soon_pct')/100));}
function dueOverDays(e){return Math.min(S('due_overdue_days'),Math.max(S('due_overdue_min'),Math.round((+e.rhythm||28)*S('due_overdue_pct')/100)));}
// Erfassungsdatum für nie auditierte Baustellen: die interne ID ist der Erfassungs- bzw. Importzeitpunkt
// (Date.now()) -> daraus das echte Datum ableiten. Ein später gesetztes Datum (z.B. Migration «heute»)
// wird durch das frühere ID-Datum ersetzt. Ohne plausible ID: heute (Frist läuft ab jetzt).
function idToDate(id){
  const t=Math.floor(+id);
  if(!(t>1.5e12&&t<Date.now()+86400000))return null;
  const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function ensureCreatedAt(){
  let n=0;
  data.forEach(e=>{
    if(e.lastAudit||e.resumeFrom)return;
    const idD=idToDate(e.id);
    const want=idD&&(!e.createdAt||idD<e.createdAt)?idD:(e.createdAt||today());
    if(e.createdAt!==want){e.createdAt=want;n++;}
  });
  if(n)setTimeout(()=>{try{saveNow();}catch(x){}},800);
}
// Fester Besuchstermin {days:[0..4 = Mo..Fr], time:'07:30'} (optional): Tourguide plant nur an diesen Tagen, genau zu dieser Zeit
const FV_DAYS=['Mo','Di','Mi','Do','Fr'];
function fvTime(e){const t=e&&e.fixVisit&&e.fixVisit.time;if(!t||!/^\d{1,2}:\d{2}$/.test(t))return null;const[h,m]=t.split(':').map(Number);return h*60+m;}
function fvDayOK(e,ds){if(fvTime(e)==null)return true;const d=e.fixVisit.days||[];if(!d.length||!ds)return true;return d.includes((parseDate(ds).getDay()+6)%7);}
function fvLabel(e){return fvTime(e)==null?'':((e.fixVisit.days||[]).length?e.fixVisit.days.map(i=>FV_DAYS[i]).join('/')+' ':'')+e.fixVisit.time;}
// Planung mit Uhrzeit (einmaliger Termin, z.B. Begehung 13:30): p.time 'HH:MM'
function planTimeMin(p){const t=p&&p.time;if(!t||!/^\d{1,2}:\d{2}$/.test(t))return null;const[h,m]=t.split(':').map(Number);return h*60+m;}
function planTimeTag(p){return planTimeMin(p)==null?'':`<span style="font-weight:700;color:#0369A1" title="Termin mit Uhrzeit">🕖 ${escH(p.time)}</span> `;}
// ═══ Verknüpfte Baustellen (gemeinsam auditieren, z.B. Tiefbau + Hochbau am selben Ort) ═══
// e.linkGroup = gemeinsame Kennung. Noch nie auditierte Mitglieder übernehmen den Takt der Gruppe (letztes Audit der
// anderen, linkRef) -> alle werden zusammen fällig. Danach zählt pro Einheit das EIGENE Audit (ein Bericht pro Einheit,
// jede Baustelle wird einzeln bestätigt). Planen im Detail-Panel plant alle mit, Tourguide = ein Rundgang.
function linkMembers(e){if(!e||!e.linkGroup)return[];return data.filter(x=>x.id!==e.id&&x.linkGroup===e.linkGroup&&x.active!==false);}
// Bezug zählt auch von inaktiven/pausierten Partnern (z.B. Tiefbau schon fertig): die Frist der übrigen läuft einfach weiter
function linkRef(e){if(!e||!e.linkGroup)return null;let r=null;data.filter(x=>x.id!==e.id&&x.linkGroup===e.linkGroup).forEach(x=>{const d=x.lastAudit||x.resumeFrom;if(d&&(!r||d>r))r=d;});return r;}
function linkSites(aId,bId){
  const a=data.find(x=>x.id===aId),b=data.find(x=>x.id===bId);if(!a||!b||a===b)return;
  const g=a.linkGroup||b.linkGroup||('L'+Date.now().toString(36));
  [a.linkGroup,b.linkGroup].filter(x=>x&&x!==g).forEach(old=>data.forEach(x=>{if(x.linkGroup===old)x.linkGroup=g;}));
  a.linkGroup=g;b.linkGroup=g;
  log('Verknüpft 🔗',a.name+' + '+b.name,'#0369A1','');
}
function unlinkSite(id){
  const e=data.find(x=>x.id===id);if(!e||!e.linkGroup)return;
  const g=e.linkGroup;delete e.linkGroup;
  const rest=data.filter(x=>x.linkGroup===g);if(rest.length===1)delete rest[0].linkGroup;
  log('Verknüpfung gelöst',e.name,'#0369A1','');
}
function linkFormRefresh(id){
  const cur=document.getElementById('f-link-cur');if(!cur)return;
  const e=id?data.find(x=>x.id===id):null,m=e?data.filter(x=>x.id!==e.id&&e.linkGroup&&x.linkGroup===e.linkGroup):[];
  cur.innerHTML=m.length?m.map(x=>`<div style="display:flex;align-items:center;gap:6px;font-size:12px;padding:3px 0">🔗 ${bsLabel(x)}<button type="button" onclick="unlinkSite(${x.id});linkFormRefresh(${e.id});saveNow();renderAll()" style="margin-left:auto;padding:2px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer">lösen</button></div>`).join(''):'';
  const pk=document.getElementById('f-link-pick');if(pk)pk.innerHTML=bsPickerHTML('f-link-sel','width:100%');
}
function dl(e,now){
  // Nie auditierte Baustellen: Rhythmus läuft ab Erfassungsdatum – verknüpfte ab dem letzten Audit der Gruppe
  let ref=e.lastAudit||e.resumeFrom;
  if(!ref)ref=linkRef(e);
  ref=ref||e.createdAt;
  if(!ref)return-999;
  // Ganze Kalendertage (lokal): Fälligkeitsdatum minus heutiges Datum – nicht abhängig von der Uhrzeit oder der Sommerzeit
  const n=new Date(now||Date.now()),n0=new Date(n.getFullYear(),n.getMonth(),n.getDate());
  return Math.round((dueDate(e,ref)-n0)/86400000);
}
// Fälligkeitsdatum (lokales Datum, 00:00) = Bezugsdatum + Rhythmus in Kalendertagen
function dueDate(e,ref){const d=parseDate(ref);d.setDate(d.getDate()+(+e.rhythm||0));return d;}
function dotC(e){if(planned.has(e.id))return'#10B981';if(e.type==='werkhof')return'#EA580C';const s=status(e);if(s==='noaudit')return'#64748B';if(s==='paused')return'rgba(148,163,184,.75)';if(s==='planned')return'#6366F1';if(s==='beratung')return'#8B5CF6';if(s==='overdue')return'#EF4444';if(s==='due')return'#F59E0B';if(s==='soon')return'#FDE047';return'#10B981';}
// ═══ STORAGE ═══
let saveT=null;
function save(){try{sbSyncMark(true);}catch(e){}clearTimeout(saveT);try{if(sbConnected&&sbBase)setSyncState('saving');}catch(e){}saveT=setTimeout(()=>{saveT=null;saveLocal();sbMarkDirty();if(!sbConnected)showToast('💾',1200);sbPush();},900);}
// Immediate save for critical actions (no debounce)
function saveNow(){try{sbSyncMark(true);}catch(e){}clearTimeout(saveT);saveT=null;saveLocal();sbMarkDirty();sbPush();}
function load(){try{const r=localStorage.getItem(SK);if(!r)return false;const p=JSON.parse(r);if(p.data){data=p.data;ensureCreatedAt();ensurePersonalHistory();}if(p.plans)plans=p.plans;if(p.tlog)tlog=p.tlog;if(p.auditors)auditors=p.auditors;if(p.ferien)ferien=p.ferien;if(p.ferienWunsch)ferienWunsch=p.ferienWunsch;if(p.rapporte){rapporte=p.rapporte;normalizeRapporte();}if(p.ghostAudits)window._ghostAudits=p.ghostAudits;if(p.personAudits)personAudits=p.personAudits;try{window._piCollectBox=JSON.parse(localStorage.getItem('anliker_pi_collectbox')||'[]');}catch(e){window._piCollectBox=[];}try{window._tempWorkers=JSON.parse(localStorage.getItem('anliker_temp_workers')||'[]');}catch(e){window._tempWorkers=[];}try{window._orsKey=localStorage.getItem('anliker_ors_key')||'';}catch(e){}return true;}catch(e){return false;}}
function showToast(m,d=2500){const t=document.getElementById('toast');t.textContent=m;t.style.display='block';clearTimeout(t._t);t._t=setTimeout(()=>t.style.display='none',d);}
// ═══ DIALOGE & RÜCKGÄNGIG ═══
// Ersetzt die Browser-Fenster confirm()/prompt(). Rückgabe: true/false, beim Textfeld der Text
// bzw. null, bei einem dritten Knopf (extra) den Wert 'extra'.
function uiDialog({msg,input=false,def='',ok='OK',cancel='Abbrechen',extra=null,danger=false,pw=false}){
  return new Promise(res=>{
    const bg=document.createElement('div');bg.className='ui-dlg-bg';
    bg.innerHTML=`<div class="ui-dlg" role="dialog" aria-modal="true"><div class="ui-dlg-msg"></div>${input?`<input class="ui-dlg-inp" type="${pw?'password':'text'}"${pw?' autocomplete="current-password"':''}>`:''}<div class="ui-dlg-btns">${extra?'<button type="button" class="ui-btn" data-v="extra"></button>':''}<button type="button" class="ui-btn" data-v="cancel"></button><button type="button" class="ui-btn ui-btn-pri${danger?' ui-btn-danger':''}" data-v="ok"></button></div></div>`;
    bg.querySelector('.ui-dlg-msg').textContent=msg;
    bg.querySelector('[data-v=ok]').textContent=ok;
    bg.querySelector('[data-v=cancel]').textContent=cancel;
    if(extra)bg.querySelector('[data-v=extra]').textContent=extra;
    const inp=bg.querySelector('.ui-dlg-inp');if(inp)inp.value=def||'';
    const done=v=>{document.removeEventListener('keydown',key,true);bg.remove();res(v==='ok'?(input?inp.value:true):v==='extra'?'extra':(input?null:false));};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();done('cancel');}else if(e.key==='Enter'&&(inp||document.activeElement?.dataset?.v!=='cancel')){e.preventDefault();done('ok');}};
    bg.addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(v)done(v);else if(e.target===bg)done('cancel');});
    document.addEventListener('keydown',key,true);
    document.body.appendChild(bg);
    setTimeout(()=>{if(inp){inp.focus();inp.select();}else bg.querySelector('[data-v=ok]').focus();},30);
  });
}
// Formular-Dialog: fields=[{k,l,type:'text'|'date'|'select',v,opts:[...]}]. validate(vals) -> Fehlertext oder ''.
// Rückgabe: Objekt mit den Werten oder null (abgebrochen).
function uiForm({title,fields,ok='Speichern',validate,extra=null,danger=false}){
  return new Promise(res=>{
    const bg=document.createElement('div');bg.className='ui-dlg-bg';
    bg.innerHTML=`<div class="ui-dlg" role="dialog" aria-modal="true"><div class="ui-dlg-msg" style="font-weight:700"></div><div class="ui-form"></div><div class="ui-form-err" style="display:none;color:#DC2626;font-size:12px;margin:-8px 0 12px"></div><div class="ui-dlg-btns">${extra?'<button type="button" class="ui-btn ui-btn-danger" style="margin-right:auto;color:#fff" data-v="extra"></button>':''}<button type="button" class="ui-btn" data-v="cancel">Abbrechen</button><button type="button" class="ui-btn ui-btn-pri${danger?' ui-btn-danger':''}" data-v="ok"></button></div></div>`;
    bg.querySelector('.ui-dlg-msg').textContent=title;bg.querySelector('[data-v=ok]').textContent=ok;
    if(extra)bg.querySelector('[data-v=extra]').textContent=extra;
    const form=bg.querySelector('.ui-form');
    fields.forEach(f=>{
      const w=document.createElement('label');w.style.cssText='display:block;font-size:12px;color:var(--tx2);margin-bottom:10px';w.textContent=f.l;
      const el=document.createElement(f.type==='select'?'select':'input');
      if(f.type!=='select')el.type=f.type||'text';else(f.opts||[]).forEach(o=>{const op=document.createElement('option');op.value=o;op.textContent=o;el.appendChild(op);});
      el.className='ui-dlg-inp';el.style.margin='4px 0 0';el.dataset.k=f.k;el.value=f.v??'';
      w.appendChild(el);form.appendChild(w);
    });
    const vals=()=>{const o={};form.querySelectorAll('[data-k]').forEach(el=>o[el.dataset.k]=el.value.trim());return o;};
    const err=bg.querySelector('.ui-form-err');
    const done=v=>{
      if(v==='ok'){const o=vals(),m=validate?validate(o):'';if(m){err.textContent=m;err.style.display='block';return;}}
      document.removeEventListener('keydown',key,true);bg.remove();
      res(v==='ok'?vals():v==='extra'?'extra':null);
    };
    const key=e=>{if(e.key==='Escape'){e.preventDefault();done('cancel');}else if(e.key==='Enter'){e.preventDefault();done('ok');}};
    bg.addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(v)done(v);else if(e.target===bg)done('cancel');});
    document.addEventListener('keydown',key,true);document.body.appendChild(bg);
    setTimeout(()=>form.querySelector('[data-k]')?.focus(),30);
  });
}
function askConfirm(msg,o={}){return uiDialog({msg,...o});}
function askText(msg,def='',o={}){return uiDialog({msg,input:true,def,ok:'Speichern',...o});}
// Passwort-Schutz für Aktionen, die Daten für ALLE löschen oder ersetzen: das eigene Anmelde-Passwort muss
// nochmals eingegeben werden. Geprüft wird bei Supabase mit einem eigenen, nicht gespeicherten Client –
// die laufende Sitzung bleibt unberührt. Rückgabe true = bestätigt. Max. 3 Versuche.
async function askAdminPw(what){
  const email=_authUser&&_authUser.email;
  if(!email||!window.supabase){showToast('⚠ Passwort-Prüfung nicht möglich – bitte neu anmelden',4000);return false;}
  const {url,key}=sbCfg();
  for(let i=0;i<3;i++){
    const pw=await uiDialog({msg:`🔒 ${what}\n\nZur Sicherheit bitte dein Anmelde-Passwort eingeben (${email}):`+(i?`\n\n⚠ Passwort falsch (Versuch ${i+1} von 3)`:''),input:true,pw:true,ok:'Bestätigen',danger:true});
    if(pw===null)return false;
    if(!pw)continue;
    try{
      const c=window.supabase.createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
      const {error}=await c.auth.signInWithPassword({email,password:pw});
      if(!error)return true;
    }catch(e){showToast('⚠ Passwort-Prüfung fehlgeschlagen: '+e.message,4000);return false;}
  }
  showToast('✕ Passwort dreimal falsch – abgebrochen',3500);
  return false;
}
// Voll-Admin-Recht frisch in der Datenbank prüfen (rpc/is_app_admin). Ohne Verbindung zur Datenbank: nicht erlaubt,
// solange jemand angemeldet ist (sonst würde die Änderung später beim Abgleich teilweise verworfen). Rückgabe true = Admin.
async function sbAdminNow(what){
  if(!sbConnected){if(_authUser){showToast('⚠ '+what+': keine Verbindung zur Datenbank – Berechtigung kann nicht geprüft werden. Bitte später nochmals versuchen.',6000);return false;}return true;}
  const ok=await sbFetch('rpc/is_app_admin',{method:'POST',body:'{}'});
  if(ok===true)return true;
  showToast(ok===false?'⚠ '+what+': keine Admin-Berechtigung in der Datenbank':'⚠ '+what+': Berechtigung konnte nicht geprüft werden (Verbindung?) – bitte nochmals versuchen',6000);
  return false;
}
// Rückgängig: vor einer Änderung aufrufen. Nach der Änderung erscheint unten ein Hinweis mit
// «Rückgängig». Rückgängig nimmt nur die eigene Änderung zurück (Merge), Änderungen anderer
// Benutzer, die inzwischen dazugekommen sind, bleiben erhalten.
function undoPoint(label,refresh,icon){
  const before=mgClone(sbCollect());
  setTimeout(()=>{
    const after=mgClone(sbCollect());
    if(mgEq(before,after))return;
    showUndo(label,()=>{
      sbApply(mgMergeAll(after,before,sbCollect()));
      saveNow();sbRefreshUI();
      try{if(refresh)refresh();}catch(e){console.warn(e);}
      showToast('↩ Rückgängig gemacht',2000);
    },icon);
  },0);
}
function showUndo(label,onUndo,icon){
  let el=document.getElementById('undo-toast');
  if(!el){el=document.createElement('div');el.id='undo-toast';el.innerHTML='<span></span><button type="button">Rückgängig</button>';document.body.appendChild(el);}
  const t=document.getElementById('toast');if(t)t.style.display='none';
  el.querySelector('span').textContent=(icon||'🗑')+' '+label;
  el.querySelector('button').onclick=()=>{el.style.display='none';clearTimeout(el._t);onUndo();};
  el.style.display='flex';clearTimeout(el._t);el._t=setTimeout(()=>{el.style.display='none';},8000);
}
function dlJSON(obj,fn){const b=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=fn;a.click();}
// Routen-Schlüssel gehört nicht in heruntergeladene Dateien (Sicherung, Rettungskopie)
function backupVals(o){const c={...o};delete c.orsKey;return c;}
function teamExport(){dlJSON({...backupVals(sbCollect()),tlog,savedAt:new Date().toISOString(),type:'team',v:2},'anliker_backup_'+today()+'.json');showToast('📤 Sicherung heruntergeladen',3000);}
// Sicherungsdatei vollständig prüfen, BEVOR etwas übernommen wird. Rückgabe: Fehlertext ('' = in Ordnung).
// Fehlende optionale Felder sind erlaubt (ältere Sicherungen); vorhandene Felder müssen den richtigen Typ haben.
function backupCheck(p){
  if(!p||typeof p!=='object'||Array.isArray(p))return'Die Datei enthält keine Sicherung';
  const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const arrObj=['data','plans','ferien','ghostAudits','personAudits','beratPlan','persons','piCollectBox','tempWorkers','ferienWunsch','rapporte','tlog'];
  if(!Array.isArray(p.data))return'Feld «data» (Baustellen) fehlt oder ist keine Liste';
  for(const f of arrObj){
    if(p[f]===undefined||p[f]===null)continue;
    if(!Array.isArray(p[f]))return`Feld «${f}» ist keine Liste`;
    const i=p[f].findIndex(x=>!isObj(x));if(i>=0)return`Feld «${f}», Eintrag ${i+1}: kein gültiger Eintrag`;
  }
  // Unterstrukturen der Baustellen, die die App direkt als Liste/Objekt verwendet (fehlend = erlaubt, ältere Backups)
  for(let i=0;i<p.data.length;i++){const e=p.data[i],w=`Feld «data», Eintrag ${i+1}${e&&e.name?' ('+String(e.name).slice(0,40)+')':''}`;
    for(const k of ['auditHistory','personalHistory','beratungen']){if(e[k]==null)continue;
      if(!Array.isArray(e[k]))return`${w}: «${k}» ist keine Liste`;
      const j=e[k].findIndex(x=>!isObj(x));if(j>=0)return`${w}: «${k}», Eintrag ${j+1} ungültig`;}
    for(const k of ['pspAliases','nameAliases'])if(e[k]!=null&&!(Array.isArray(e[k])&&e[k].every(x=>typeof x==='string')))return`${w}: «${k}» ist keine Textliste`;
    if(e.fixVisit!=null&&!(isObj(e.fixVisit)&&(e.fixVisit.days==null||Array.isArray(e.fixVisit.days))))return`${w}: «fixVisit» hat ein ungültiges Format`;
    for(const k of ['lat','lng'])if(e[k]!=null&&e[k]!==''&&!Number.isFinite(+e[k]))return`${w}: «${k}» ist keine Zahl`;
    for(const k of ['name','dept','addr','psp'])if(e[k]!=null&&typeof e[k]!=='string'&&typeof e[k]!=='number')return`${w}: «${k}» ist kein Text`;
  }
  if(p.auditors!=null&&!(Array.isArray(p.auditors)&&p.auditors.every(a=>typeof a==='string')))return'Feld «auditors» ist keine Namensliste';
  for(const f of ['auditorMeta','auditorColors'])if(p[f]!=null&&!isObj(p[f]))return`Feld «${f}» hat ein ungültiges Format`;
  // Angaben pro Auditor (Review v3.65 H4): von Tourguide, Auditoren-Verwaltung und Login direkt als Liste/Zahl/Text verwendet
  if(p.auditorMeta)for(const a in p.auditorMeta){const m=p.auditorMeta[a],w=`Feld «auditorMeta», Auditor «${String(a).slice(0,40)}»`;
    if(m==null)continue;if(!isObj(m))return`${w}: kein gültiger Eintrag`;
    for(const k of ['prefDepts','exclDepts','loginAliases'])if(m[k]!=null&&!(Array.isArray(m[k])&&m[k].every(x=>typeof x==='string')))return`${w}: «${k}» ist keine Textliste`;
    for(const k of ['homeLat','homeLng','regionLat','regionLng','regionKm','soll','qms','ums','ams'])if(m[k]!=null&&m[k]!==''&&!Number.isFinite(+m[k]))return`${w}: «${k}» ist keine Zahl`;
    for(const k of ['home','regionPlace','title'])if(m[k]!=null&&typeof m[k]!=='string')return`${w}: «${k}» ist kein Text`;}
  if(p.auditorColors)for(const a in p.auditorColors)if(typeof p.auditorColors[a]!=='string')return`Feld «auditorColors», Auditor «${String(a).slice(0,40)}»: keine Farbe`;
  if(p.deptMeta!=null){
    if(!isObj(p.deptMeta))return'Feld «deptMeta» hat ein ungültiges Format';
    if(p.deptMeta.customDepts!=null&&!Array.isArray(p.deptMeta.customDepts))return'Feld «deptMeta.customDepts» ist keine Liste';
    if(p.deptMeta.deptMeta!=null&&!isObj(p.deptMeta.deptMeta))return'Feld «deptMeta.deptMeta» hat ein ungültiges Format';
  }
  if(p.auditTarget!=null&&!Number.isFinite(+p.auditTarget))return'Feld «auditTarget» ist keine Zahl';
  if(p.orsKey!=null&&typeof p.orsKey!=='string')return'Feld «orsKey» ist kein Text';
  return'';
}
async function loadJSON(file,fromModal=false){if(!file)return;if(!await askAdminPw('Backup laden (ersetzt die Daten für alle Benutzer)'))return;
  // Review v3.65 H5: Voll-Admin-Recht JETZT in der Datenbank prüfen (nicht nur die Anzeige) – sonst würde der Server nur einen Teil übernehmen
  if(!await sbAdminNow('Backup laden'))return;
  const r=new FileReader();r.onload=async e=>{
  const st=document.getElementById('json-st');
  let p;try{p=JSON.parse(e.target.result);}catch(ex){showToast('⚠ Fehler: Datei ist kein lesbares JSON',4000);return;}
  const err=backupCheck(p);if(err){if(st)st.textContent='⚠ '+err;showToast('⚠ Sicherung nicht geladen: '+err,6000);return;}
  // Sync während des ganzen Ladens anhalten (kein normales Speichern eines halben Stands dazwischen)
  const sync=!!(sbConnected&&sbBase),locked=sync&&await sbLock();
  if(sync&&!locked){const m='Speichern läuft noch – bitte gleich nochmals versuchen';if(st)st.textContent='⚠ '+m;showToast('⚠ '+m,5000);return;}
  try{await loadJSONApply(p,st,fromModal);}finally{if(locked)sbUnlock();}
};r.readAsText(file);}
// Übernahme einer geprüften Sicherung (läuft bei Team-Sync unter sbLock)
async function loadJSONApply(p,st,fromModal){
  const vals={};for(const f in SB_FIELDS)if(p[f]!==undefined&&p[f]!==null)vals[f]=p[f];
  if(!vals.orsKey)delete vals.orsKey;                      // ohne Schlüssel: eingerichteten Routen-Dienst behalten
  // Übernahme mit Rückfall: scheitert ein Feld beim Übernehmen, wird der alte Stand wiederhergestellt (kein Speichern, kein Sync)
  const before=mgClone(sbCollect()),tlogBefore=tlog;
  try{for(const f in vals){const v=mgSafe(mgClone(vals[f]));try{SB_FIELDS[f].set(v);}catch(ex){throw new Error(`Feld «${f}»: ${ex.message}`);}}if(Array.isArray(p.tlog))tlog=mgSafe(p.tlog);}
  catch(ex){for(const f in before){try{SB_FIELDS[f].set(before[f]);}catch(e2){}}tlog=tlogBefore;if(st)st.textContent='⚠ '+ex.message;showToast('⚠ Sicherung nicht geladen: '+ex.message,6000);return;}
  // Probe-Anzeige VOR dem Speichern: scheitert sie an einem Feld, das die Prüfung nicht kennt → alter Stand, kein Speichern, kein Sync
  try{sbRefreshUI();if(typeof renderXL==='function')renderXL();}
  catch(ex){for(const f in before){try{SB_FIELDS[f].set(before[f]);}catch(e2){}}tlog=tlogBefore;try{sbRefreshUI();}catch(e3){}
    const m='Die Daten lassen sich nicht anzeigen ('+ex.message+')';if(st)st.textContent='⚠ '+m;showToast('⚠ Sicherung nicht geladen: '+m,6000);return;}
  // Mit supabase/admin-funktionen.sql: ganze Sicherung in EINEM Datenbank-Vorgang (Admin-Rolle geprüft, ganz oder gar nicht)
  if(sbConnected&&sbBase){
    const back=()=>{for(const f in before){try{SB_FIELDS[f].set(before[f]);}catch(e2){}}tlog=tlogBefore;try{sbRefreshUI();}catch(e3){}};
    const sent={};for(const f in vals)sent[f]=SB_FIELDS[f].get();const row=sbRowFrom(mgClone(sent));row.updated_by=currentUser||'';
    const res=await sbRpcRow('app_restore_backup',{p:row});
    if(res.row)sbMergeRemote(res.row);else if(!res.missing)back();
    if(res.row){saveLocal();sbWriteLog(['Sicherung geladen ('+data.length+' Baustellen, '+plans.length+' Planungen)']);}
    else if(!res.missing){saveLocal();const m='Sicherung nicht geladen: '+sbRpcErrText(res.err)+' – es wurde nichts geändert';if(st)st.textContent='⚠ '+m;showToast('⚠ '+m,7000);return;}
    else{_sbRestoring=true;saveNow();}   // Skript noch nicht ausgeführt: bisheriger Weg
  }else{_sbRestoring=true;saveNow();}
  if(st)st.textContent=`✓ ${data.length} Baustellen, ${plans.length} Planungen`;buildCalBS();if(fromModal)setTimeout(closeModal,1400);else showToast('✓ Sicherung geladen',2500);
}



