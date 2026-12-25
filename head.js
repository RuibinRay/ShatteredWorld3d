// head.js: every hero's own head (Ray, 2026-12-24: "Different faces").
// The kit has one head for all 65: narrow, with a pointed chin and a nose three millimetres high, its front shaded as a smooth egg.
// Whatever was drawn on it looked like the same person. That head is measured here once, direction by direction, on a grid that is
// finest over the face, and pushed into shape for each hero: how wide the cheekbones, the jaw and the chin are, how long the face is, the
// ridge of the brow, the hollows of the eyes and the cheeks, the lips, and a nose of their own. The skull above the brows is left alone, but for
// `top`, so that hair, hats and hoods still fit, and whatever lies on the face goes with it (`shift`, `fitted`).
//   HEAD[id] = 'type key:value ...', in millimetres; TYPE holds the heads that the others are made from. Keys:
//   ck cheekbones wider (+) or narrower, jaw half the width at the mouth, chin half its width, sq a jaw with corners, lg a longer face,
//   cf the chin forward, cb cheekbones that stand out, ch cheeks full (+) or hollow (-), br the ridge of the brow, so how deep the eyes lie,
//   lip how full the lips are, fat a second chin,
//   n the nose: how far out, half its width at the wings, its tip higher (+) or lower (-), the bridge hooked (+) or dished (-),
//   top the crown lower, hair and all: a bare or a close-cropped head was an egg with a face at its foot,
//   wd, sz the whole head narrower or smaller, hair and all, as a share of 1
import * as THREE from 'three';

const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (v, s) => Math.exp(-(v / s) * (v / s));
const SAME = location.search.includes('samehead');      // ?samehead: the one head of the kit for everybody, to compare
// the piece of the face that is drawn on: the left edge, the lower edge and the side of a square, in metres (face.js)
export const FIELD = [-0.1, 1.485, 0.2];

const TYPE = {
  base: { n: [0, 9, 0, 0] },
  boy: { jaw: 58, chin: 24, sq: 1, cf: 1, cb: 1, br: 1.5, so: 3, lip: 1, n: [9, 9, 0, 0] },
  man: { ck: 1, jaw: 63.5, chin: 29, sq: 2.5, lg: 4, cf: 3, cb: 1.5, ch: -1, br: 3, so: 4.5, lip: 1.5, n: [13, 10.5, 0, 0] },
  rugged: { ck: 2, jaw: 70, chin: 35, sq: 4, lg: 6, cf: 4, cb: 2, ch: -1, br: 5, so: 6, lip: 2, n: [15, 14, -1, 1] },
  lady: { jaw: 56, chin: 20.5, sq: 0.8, lg: -1.5, cf: 1, cb: 1.5, ch: 0.3, br: 0.5, so: 3, lip: 2.5, n: [9.5, 7.5, 1, 0] },
  girl: { ck: 1, jaw: 56.5, chin: 21.5, lg: -5, ch: 3, so: 2, lip: 1.5, n: [6, 7, 2, -1] },
};
const HEAD = {
  kael: 'boy jaw:59 chin:22 sq:2 n:11.5,12,0,0', nyra: 'lady lg:5 jaw:54 chin:20 sq:1.5 ck:-3 cb:2.5 br:1.5 n:12.5,6.5,-0.5,0.6 wd:0.96', fenn: 'man', isolde: 'lady lg:6 jaw:54 chin:19 wd:0.97 cb:3.2 ch:-2 top:14 n:16.5,7.5,-1.2,0.8', brakk: 'rugged jaw:75 chin:39 sq:6 br:7 so:7 n:13,18,-1,0 top:24', pyra: 'lady lg:1 br:1.5 n:13,7,1,0 cb:3.5 ch:-1.8 top:8 jaw:60 sq:4.5 chin:22',
  gale: 'man jaw:62 chin:26 lg:2 n:13,10,0,0', ashka: 'lady jaw:64 chin:28 sq:3 cb:4 lip:5.5 br:2 n:9.5,13,0,0 top:24', dyna: 'girl jaw:63 chin:27 ck:2 ch:5 n:6.5,9,2.5,-1', vesper: 'lady', orin: 'man jaw:68 chin:33 sq:4 br:4.5 n:15,11,0,1 top:16', mira: 'lady chin:17 lg:-2 jaw:54 sq:1.5 n:11,7,0,0 top:10', noct: 'man',
  bando: 'rugged jaw:68 chin:33 lg:3 br:3 n:12,14,0,0', aldric: 'base', sen: 'boy lg:5 jaw:57.5 chin:22.5 cb:1 n:12.5,8,0,0 wd:0.97', vega: 'lady jaw:60 chin:23 cb:3 lip:5.5 lg:1 n:9.5,11.5,0,0', tessa: 'lady ck:2.5 jaw:57 chin:20 lg:-3 ch:1.5 n:7.5,7.5,3,-1.5', jax: 'rugged lg:8 jaw:69 cb:3 ch:-4 n:19,13,-2,2',
  ferra: 'lady jaw:67 chin:32 sq:5 cb:3 lip:4 br:2.5 lg:1.5 n:10.5,10.5,-0.5,0 top:20', kiri: 'lady ck:-2.5 jaw:54 chin:20 lg:-1 n:7.5,6.5,1,0', tarn: 'man jaw:66 chin:32 sq:3 br:4 lip:3.5 n:12,15,0,0', maren: 'lady ck:3 jaw:62 chin:26 lip:5.5 ch:1.5 n:10,12,0,0', yara: 'lady ck:3 cb:3 lg:0.5 n:11,10.5,0,0 top:10 jaw:63.5 chin:27', brann: 'rugged ck:5 jaw:76 chin:40 br:6 lg:4 n:17,18,-1,0 top:12',
  rook: 'man jaw:64 chin:29 lg:2 n:13,10,1,0', sable: 'lady chin:20 ck:1', dune: 'lady ck:1 cb:4 n:7.5,7.5,0,0', moro: 'man ck:-2 so:7 n:15,8,-1,0 wd:0.95 jaw:57.5 chin:24 cb:3 ch:-3 lg:9', pell: 'man lg:2 jaw:58 chin:22 cb:2 n:13,8,0,0', hollis: 'rugged ck:3 jaw:72 ch:3 n:17,19,-2,0 top:22',
  kestra: 'lady ck:3.5 jaw:58.5 sq:2.5 chin:19 lg:-3 br:2 n:8.5,7,1,0', ivo: 'rugged jaw:76 chin:38 sq:7 br:6 lg:3 n:13,18,0,0', nami: 'lady ck:-3 lg:4 jaw:56 chin:19 cb:4 ch:-4.5 n:12.5,7,0,0.5 wd:0.97', lin: 'lady lg:3.5 jaw:57 chin:22 n:12,7,0,0', corvin: 'man lg:10 jaw:56 chin:20 cb:4 ch:-4 lip:3 n:16,9,-1,1 wd:0.96', thorne: 'man lg:8 jaw:61 chin:27 n:17,8.5,-1,1 wd:0.97 cb:4 ch:-3',
  ume: 'girl jaw:57 chin:21.5 lg:-6 ch:5 n:5,7,3,-1 sz:1.05', tarek: 'rugged lg:7 jaw:68 chin:34 cb:2.5 ch:-2 n:21,13,-3,5', isa: 'lady jaw:60 chin:23 ch:3.5 lg:-2.5 n:8,6.5,0,0 top:10', garo: 'base', mika: 'lady ck:1 jaw:56 chin:18.5 lip:3.5 lg:-1 cb:3.5 ch:-1.5 n:10.5,7,1,0', oda: 'rugged jaw:74 chin:37 cb:4 lip:4 br:3 lg:5 n:13,17,-1,0 top:24', convergence: 'man lg:6', vex: 'man cb:2 wd:0.97 jaw:63.5 chin:29 sq:3.5 lg:6 top:16 n:16,11,0,0',
  zara: 'lady jaw:61 chin:21 sq:3 cb:3 lip:3 lg:1 n:11,7.5,0,0.5', coda: 'girl jaw:58 chin:20 ch:3 n:6,6.5,2.5,-1 sz:1.03', vesna: 'lady ck:-1 lg:4 jaw:55 chin:18.5 cb:4.5 ch:-4 n:13.5,7,0,0.5', apis: 'girl jaw:62 chin:26 lip:4.5 ch:4 n:7,12,1,-1', hex: 'lady ck:-3 jaw:56 chin:21 cb:4 ch:-6 lip:5 lg:3 n:9,8.5,1,0 wd:0.97', lux: 'lady ck:1.5 jaw:53.5 chin:16.5 lg:-3 n:7.5,6.5,1.5,0', fumi: 'rugged',
  slick: 'base jaw:76 chin:44 ck:3 ch:3 top:14', kova: 'man jaw:67 chin:32 sq:4 cb:2 n:13,11.5,0,0', hart: 'man lg:6 jaw:61 chin:25.5 sq:2.5 cb:2 ch:-1 n:16,9,-0.5,0.6 wd:0.98', elixa: 'girl jaw:55 chin:18 lg:0 ck:1.5 ch:0 n:8,7,2,-1', tor: 'base', opal: 'girl jaw:59 chin:22 ch:5 n:5.5,6.5,2.5,-1 sz:1.03', taro: 'rugged ck:8 jaw:81 chin:41 sq:0 ch:9 br:4 lg:4 fat:8 n:14,20,0,0 top:14', rue: 'lady chin:21 jaw:57 n:12,7.5,0,0',
  mako: 'rugged lg:6 jaw:70 br:5.5 cb:3 ch:-2 n:15,13,-1,1 top:12', sora: 'girl jaw:56 chin:22.5 lg:-5 n:5.5,6.5,3,-1 sz:1.05', ryo: 'man jaw:65 chin:30 sq:3.5 br:3.5 n:14,10.5,0,0 top:14', itsuki: 'man lg:3 jaw:57 chin:21 cb:2 ch:-2 n:12,7.5,0,0 wd:0.97', itsuki2: 'man lg:8 jaw:56 chin:20 cb:3 ch:-3 n:13,8,0,0',
};

// the bare head: how far its skin is from the point C in tenths of a millimetre. A row for each of EL (degrees up), a column for each of AZ (degrees round
// from the front to the back; the other side is the same). Measured on the kit's head__skin without its ears
const CY = 1.605, AZ = [0, 1.5, 3.2, 5, 7, 9.6, 13, 17.5, 22.5, 28, 33.5, 39, 45, 51, 57, 63, 70, 77.5, 86, 96, 108, 121, 135, 150, 165, 180], EL = [-90, -80, -71, -64, -59.5, -56, -52.9, -49.8, -46.7, -43.6, -40.5, -37.4, -34.3, -31.2, -28, -25, -23.3, -21.6, -19.9, -18.2, -16.5, -14.5, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15, 18.5, 24, 31, 39, 48, 58, 70, 90];
const R = [
  [956, 956, 956, 956, 956, 956, 955, 955, 955, 954, 953, 953, 952, 951, 950, 949, 948, 947, 946, 945, 943, 942, 941, 940, 939, 939],
  [1026, 1026, 1026, 1026, 1025, 1024, 1022, 1020, 1016, 1011, 1005, 999, 992, 985, 978, 971, 963, 955, 946, 937, 927, 918, 910, 904, 901, 900],
  [1130, 1129, 1128, 1127, 1125, 1122, 1116, 1107, 1095, 1081, 1067, 1051, 1034, 1019, 1003, 989, 973, 958, 942, 927, 912, 899, 888, 880, 875, 874],
  [1236, 1235, 1233, 1229, 1224, 1215, 1201, 1182, 1159, 1133, 1108, 1083, 1059, 1035, 1014, 994, 974, 955, 936, 918, 901, 887, 877, 869, 865, 864],
  [1288, 1287, 1285, 1281, 1274, 1261, 1242, 1216, 1184, 1150, 1119, 1091, 1063, 1036, 1013, 991, 969, 948, 929, 910, 894, 883, 874, 867, 862, 861],
  [1302, 1301, 1298, 1293, 1285, 1269, 1244, 1213, 1178, 1142, 1110, 1082, 1054, 1028, 1006, 984, 962, 941, 922, 905, 890, 878, 869, 863, 859, 858],
  [1294, 1292, 1289, 1281, 1270, 1252, 1226, 1193, 1158, 1124, 1094, 1067, 1040, 1016, 994, 975, 954, 934, 915, 898, 884, 873, 867, 862, 858, 857],
  [1275, 1272, 1267, 1258, 1246, 1227, 1202, 1170, 1136, 1104, 1075, 1050, 1024, 1002, 981, 962, 943, 924, 907, 892, 879, 871, 866, 862, 860, 859],
  [1250, 1247, 1242, 1233, 1221, 1203, 1179, 1148, 1116, 1085, 1057, 1032, 1008, 986, 968, 949, 932, 915, 900, 886, 875, 869, 866, 864, 861, 860],
  [1222, 1219, 1215, 1207, 1195, 1179, 1156, 1127, 1097, 1067, 1040, 1016, 993, 972, 954, 938, 921, 906, 891, 879, 871, 868, 866, 865, 863, 862],
  [1192, 1189, 1186, 1180, 1170, 1156, 1135, 1109, 1079, 1050, 1025, 1002, 980, 960, 941, 927, 910, 897, 883, 873, 869, 868, 868, 868, 866, 866],
  [1162, 1159, 1156, 1152, 1144, 1132, 1114, 1090, 1063, 1037, 1011, 990, 968, 950, 931, 916, 901, 889, 877, 870, 868, 870, 873, 873, 872, 872],
  [1135, 1132, 1129, 1127, 1121, 1110, 1096, 1073, 1049, 1024, 1000, 979, 958, 941, 923, 908, 893, 881, 871, 866, 865, 871, 876, 878, 877, 877],
  [1114, 1111, 1108, 1106, 1102, 1091, 1078, 1059, 1038, 1013, 991, 971, 951, 933, 916, 900, 887, 874, 866, 862, 864, 872, 882, 885, 884, 884],
  [1101, 1097, 1094, 1091, 1088, 1077, 1064, 1047, 1027, 1005, 985, 965, 946, 927, 912, 896, 883, 870, 863, 859, 863, 875, 889, 894, 894, 894],
  [1097, 1093, 1089, 1085, 1081, 1071, 1056, 1039, 1020, 1000, 981, 961, 944, 924, 909, 891, 879, 865, 859, 856, 862, 877, 894, 901, 901, 901],
  [1096, 1092, 1087, 1083, 1079, 1068, 1053, 1035, 1015, 996, 978, 958, 941, 921, 907, 889, 876, 863, 857, 854, 862, 878, 897, 906, 906, 906],
  [1093, 1089, 1084, 1079, 1074, 1064, 1048, 1031, 1011, 993, 975, 956, 939, 920, 905, 888, 874, 862, 857, 854, 863, 881, 901, 912, 912, 912],
  [1091, 1086, 1080, 1075, 1071, 1061, 1045, 1027, 1008, 990, 973, 955, 938, 919, 904, 887, 873, 861, 856, 854, 864, 883, 906, 918, 919, 918],
  [1088, 1084, 1078, 1073, 1067, 1059, 1042, 1024, 1005, 989, 971, 955, 937, 919, 903, 885, 871, 858, 853, 852, 863, 885, 910, 924, 925, 925],
  [1083, 1079, 1073, 1068, 1063, 1055, 1039, 1021, 1002, 986, 969, 953, 935, 916, 900, 883, 869, 856, 851, 851, 863, 886, 913, 929, 930, 930],
  [1069, 1065, 1061, 1056, 1052, 1045, 1031, 1015, 998, 983, 966, 951, 933, 915, 898, 882, 867, 855, 850, 850, 864, 889, 917, 935, 937, 937],
  [1052, 1049, 1044, 1041, 1038, 1033, 1021, 1007, 992, 979, 963, 950, 931, 915, 898, 882, 867, 856, 850, 851, 866, 893, 924, 944, 947, 947],
  [1034, 1031, 1027, 1024, 1022, 1019, 1010, 999, 987, 975, 961, 949, 931, 915, 898, 883, 867, 856, 850, 852, 868, 898, 932, 955, 959, 960],
  [1016, 1014, 1011, 1010, 1008, 1006, 1000, 992, 983, 973, 960, 949, 932, 917, 899, 885, 868, 857, 851, 854, 872, 903, 940, 966, 971, 972],
  [1001, 999, 997, 996, 996, 996, 992, 987, 981, 972, 962, 951, 934, 921, 903, 889, 872, 861, 855, 858, 877, 911, 950, 979, 985, 987],
  [994, 992, 990, 989, 989, 990, 988, 985, 981, 974, 965, 954, 939, 926, 908, 894, 877, 867, 860, 864, 884, 920, 961, 993, 1000, 1002],
  [992, 991, 989, 989, 989, 990, 989, 987, 986, 979, 971, 961, 946, 933, 915, 902, 884, 874, 867, 871, 893, 930, 973, 1007, 1015, 1017],
  [994, 993, 991, 991, 991, 993, 993, 992, 992, 987, 980, 970, 956, 943, 925, 911, 893, 883, 876, 881, 903, 942, 987, 1023, 1032, 1034],
  [1000, 999, 998, 997, 998, 1000, 1000, 999, 1001, 996, 990, 980, 967, 954, 936, 922, 905, 895, 887, 892, 915, 955, 1002, 1040, 1050, 1052],
  [1010, 1009, 1008, 1007, 1008, 1010, 1010, 1010, 1012, 1007, 1002, 992, 980, 966, 949, 935, 917, 907, 900, 905, 929, 970, 1018, 1058, 1069, 1072],
  [1024, 1022, 1021, 1020, 1021, 1023, 1024, 1024, 1026, 1022, 1017, 1007, 995, 982, 965, 951, 933, 923, 915, 921, 946, 988, 1037, 1079, 1091, 1094],
  [1042, 1040, 1039, 1038, 1039, 1041, 1041, 1041, 1044, 1039, 1036, 1026, 1015, 1001, 985, 971, 955, 945, 937, 943, 969, 1011, 1061, 1104, 1118, 1122],
  [1075, 1074, 1072, 1071, 1072, 1074, 1074, 1074, 1077, 1072, 1068, 1059, 1048, 1036, 1021, 1007, 992, 982, 975, 982, 1009, 1052, 1101, 1146, 1162, 1167],
  [1127, 1125, 1123, 1123, 1123, 1125, 1125, 1124, 1125, 1120, 1116, 1107, 1097, 1085, 1072, 1059, 1046, 1038, 1032, 1041, 1067, 1109, 1157, 1202, 1222, 1230],
  [1193, 1192, 1190, 1190, 1190, 1191, 1190, 1188, 1188, 1182, 1178, 1169, 1161, 1150, 1140, 1129, 1119, 1113, 1110, 1119, 1144, 1181, 1225, 1269, 1294, 1304],
  [1267, 1266, 1264, 1263, 1263, 1264, 1262, 1260, 1259, 1253, 1249, 1241, 1235, 1226, 1220, 1212, 1207, 1203, 1203, 1213, 1234, 1265, 1304, 1344, 1369, 1380],
  [1337, 1336, 1335, 1335, 1335, 1335, 1333, 1331, 1329, 1325, 1322, 1316, 1312, 1307, 1304, 1300, 1298, 1297, 1301, 1310, 1327, 1350, 1377, 1405, 1426, 1435],
  [1392, 1392, 1392, 1392, 1392, 1393, 1391, 1389, 1389, 1387, 1387, 1384, 1382, 1381, 1380, 1379, 1379, 1380, 1384, 1389, 1399, 1412, 1425, 1437, 1445, 1448],
  [1431, 1431, 1431, 1431, 1431, 1431, 1431, 1430, 1430, 1430, 1430, 1430, 1429, 1429, 1429, 1429, 1429, 1430, 1430, 1431, 1432, 1434, 1436, 1437, 1438, 1439]];
const NA = AZ.length, NE = EL.length, point = (j, i) => { const r = R[j][i] * 1e-4, q = r * Math.cos(EL[j] * D); return [q * Math.sin(AZ[i] * D), CY + r * Math.sin(EL[j] * D), q * Math.cos(AZ[i] * D)]; };
// half its width at each height, a number for every millimetre from 1.49 up to 1.67
const WIDE = (() => { const P = R.map((r, j) => r.map((v, i) => point(j, i))), out = []; for (let k = 0; k <= 180; k++) { const y = 1.49 + k * 1e-3; let m = 0.003; for (let i = 1; i < NA && AZ[i] <= 100; i++) for (let j = 4; j < NE - 1; j++) { const a = P[j][i], b = P[j + 1][i]; if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue; m = Math.max(m, a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } out.push(m); } return out; })();
const wide = (y) => { const t = clamp((y - 1.49) * 1000, 0, 179.999), i = Math.floor(t); return WIDE[i] + (WIDE[i + 1] - WIDE[i]) * (t - i); };
// a smooth line through a few points that never overshoots them
const curve = (X, Y) => { const n = X.length, s = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) s.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m[0] = s[0]; for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]);
  return (x) => { x = clamp(x, X[0], X[n - 1]); let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, u = 1 - t; return Y[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + Y[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u; }; };

const SHAPES = new Map();
// the numbers of one head, in metres
export function shapeOf(id) {
  if (SHAPES.has(id)) return SHAPES.get(id); const w = ((!SAME && HEAD[id]) || 'base').split(' '), q = Object.assign({}, TYPE[w[0]]); for (const t of w.slice(1)) { const [k, v] = t.split(':'); q[k] = k === 'n' ? v.split(',').map(Number) : +v; }
  const H = { my: w[0] === 'lady' || w[0] === 'girl' ? 1.5395 : 1.537, type: w[0], n: q.n.map((v) => v / 1000), wd: q.wd || 1, sz: q.sz || 1 }; for (const k of ['ck', 'sq', 'lg', 'cf', 'cb', 'ch', 'br', 'so', 'lip', 'fat', 'top']) H[k] = (q[k] || 0) / 1000;
  const jaw = (q.jaw ? q.jaw / 1000 : wide(1.535)), chin = (q.chin ? q.chin / 1000 : wide(1.508)); H.low = wide(1.508); H.wider = curve([1.508, 1.535, 1.585, 1.66], [chin - H.low, jaw - wide(1.535), H.ck, 0]); H.still = w[0] === 'base' && w.length === 1; SHAPES.set(id, H); return H;
}

// how much lower a point at this height lies on a head with a lower crown
const lower = (H, y) => (H.top ? H.top * sst(1.622, 1.785, y) : 0);
export const crown = (id, y) => lower(shapeOf(id), y);
// where a point of the bare head's skin is moved to: o = [dx, dy, dz, how much of it is the nose]
function shove(H, x, y, z, o) {
  const g = x < 0 ? -1 : 1, a = Math.abs(x), q = Math.hypot(x, z) || 1e-6, w = wide(y), front = sst(-0.005, 0.04, z);
  // a slice is stretched to the width of this hero's face, less and less towards the nape, and the lower face goes down
  const d = (H.wider(y) + H.sq * bell(y - 1.527, 0.01)) * (y < 1.508 ? w / H.low : 1) + H.fat * 0.5 * bell(y - 1.512, 0.014);
  let dx = g * Math.min(1, a / w) * d * sst(-0.08, -0.02, z), dy = -H.lg * sst(1.568, 1.503, y) * sst(-0.06, 0.03, z) - H.fat * bell(a, 0.06) * bell(y - 1.505, 0.014) * sst(-0.03, 0.03, z) - lower(H, y), dz = 0;
  // the relief: cheekbones, cheeks, the ridge of the brow, the hollows of the eyes, all along the way out from the middle
  const out = (H.cb * bell(a - 0.064, 0.016) * bell(y - 1.578, 0.0105) + H.ch * bell(a - 0.054, a < 0.054 ? 0.014 : 0.022) * bell(y - 1.5465, 0.0145) + H.br * (1 - sst(0.052, 0.082, a)) * bell(y - 1.6235, y > 1.6235 ? 0.013 : 0.0075) - H.so * bell(a - 0.044, a < 0.044 ? 0.017 : 0.03) * bell(y - 1.6, 0.0115)) * front;
  dx += x / q * out; dz += z / q * out;
  // the nose: a ridge from between the eyes that rises to its tip and widens to its wings, and goes back under it
  const [L, nw, up, hook] = H.n, yt = 1.5735 + up, yb = yt - 0.0115; let nose = 0;
  if (L && y < 1.607 && y > yb) { const u = Math.min(1, (1.607 - y) / (1.607 - yt)), v = Math.max(0, (yt - y) / (yt - yb)), s = 0.0052 + (nw - 0.0052) * u ** 1.7, c = Math.exp(-((a / s) ** 2.2)); dz += (L * u ** 1.25 * (1 - v ** 1.5) + hook * Math.sin(Math.PI * u) * (v ? 0 : 1)) * c * front; nose = Math.exp(-((a / (s * 1.25)) ** 2.2)) * sst(0.12, 0.45, u) * (1 - sst(0.75, 1, v)) * front; }
  // the lips, the groove under them, the chin
  dz += front * (H.lip * bell(a, 0.019) * bell(y - H.my, 0.0085) - 0.0014 * bell(a, 0.022) * bell(y - H.my + 0.0145, 0.005) + H.cf * bell(a, 0.024) * bell(y - 1.5085, 0.0115));
  o[0] = dx; o[1] = dy; o[2] = dz; o[3] = nose; return o;
}

const _o = [0, 0, 0, 0], place = (L, v) => { let i = 0; while (i < L.length - 2 && v > L[i + 1]) i++; return [i, clamp((v - L[i]) / (L[i + 1] - L[i]), 0, 1)]; };
// how far the bare skin is from C, a degrees round and e degrees up
const skin = (a, e) => { const [i, u] = place(AZ, a), [j, v] = place(EL, e), A = R[j], B = R[j + 1]; return ((A[i] * (1 - u) + A[i + 1] * u) * (1 - v) + (B[i] * (1 - u) + B[i + 1] * u) * v) * 1e-4; };
// what lies on the face goes with it: v, a point in the kit's rest pose, is moved as the skin under it is; from 25% further out than the skin it moves less, from 70% not at all
export function shift(id, v) {
  const H = shapeOf(id); if (H.still) return v; const x = v.x, y = v.y - CY, z = v.z, r = Math.hypot(x, y, z), t = lower(H, v.y); v.y -= t; if (r < 1e-5 || y > 0.06) return v;
  const s = r / skin(Math.abs(Math.atan2(x, z)) / D, Math.asin(clamp(y / r, -1, 1)) / D), f = s <= 1 ? s : 1 - sst(1.25, 1.7, s); if (f <= 0) return v;
  shove(H, x / s, CY + y / s, z / s, _o); v.x += _o[0] * f; v.y += (_o[1] + lower(H, CY + y / s)) * f; v.z += _o[2] * f; return v;
}
// the same for a whole piece of the kit: a mask, a veil, a beard
const FITTED = new Map();
export function fitted(geo, id, name = '') {
  if (shapeOf(id).still) return geo; const k = id + '|' + geo.uuid; if (FITTED.has(k)) return FITTED.get(k); const g = geo.clone(), P = g.attributes.position, v = new THREE.Vector3(), wrap = name.startsWith('head_wrap'), bare = wrap ? new Float32Array(P.count) : null;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const { x, y, z } = v; shift(id, v); if (wrap && z > 0.02) { if (Math.abs(x) < 0.074 && z > 0.05 && y > 1.57 && y < 1.63) bare[i] = 1; const c = 1 - sst(0.062, 0.08, Math.abs(x)); v.y += c * (y > 1.598 ? 0.022 * (1 - sst(1.607, 1.7, y)) : -0.008 * sst(1.55, 1.588, y)); } P.setXYZ(i, v.x, v.y, v.z); } if (bare) g.setAttribute('aFlat', new THREE.BufferAttribute(bare, 1)); g.userData = Object.assign({}, geo.userData, { shared: true }); g.boundingBox = g.boundingSphere = null; FITTED.set(k, g); return g;
}

// the kit's ears: the small pieces of its head
let EARS = null;
function ears(kit) {
  if (EARS) return EARS; const P = kit.attributes.position, N = kit.attributes.normal, I = kit.index, key = new Map(), rep = [], up = []; for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`; if (!key.has(k)) key.set(k, i); rep.push(key.get(k)); up.push(i); }
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < I.count; t += 3) { const a = top(rep[I.getX(t)]), b = top(rep[I.getX(t + 1)]); up[a] = b; up[top(rep[I.getX(t + 2)])] = top(b); }
  const size = new Map(); for (let i = 0; i < P.count; i++) { const r = top(rep[i]); size.set(r, (size.get(r) || 0) + 1); } const at = new Map(), E = { p: [], n: [], i: [] };
  for (let t = 0; t < I.count; t += 3) { if (size.get(top(rep[I.getX(t)])) > 200) continue; for (let k = 0; k < 3; k++) { const i = I.getX(t + k); if (!at.has(i)) { at.set(i, E.p.length); E.p.push([P.getX(i), P.getY(i), P.getZ(i)]); E.n.push([N.getX(i), N.getY(i), N.getZ(i)]); } E.i.push(at.get(i)); } } return (EARS = E);
}

const HEADS = new Map(), SIDE = AZ.indexOf(96), RING = []; for (let i = NA - 1; i > 0; i--) RING.push([i, -1]); for (let i = 0; i < NA - 1; i++) RING.push([i, 1]);
// { skin: the head, skinned as the kit's is; mask: the front of it, a millimetre and a half proud, on the head's bone, with the uvs of the drawing }
export function headOf(id, kit) {
  const H = shapeOf(id), as = H.still ? '' : id; if (HEADS.has(as)) return HEADS.get(as);
  const n = RING.length, at = (j, c) => (j === 0 ? 0 : j === NE - 1 ? 1 + (NE - 2) * n : 1 + (j - 1) * n + (c + n) % n), pos = [], bare = [], nose = [], idx = [];
  for (let j = 0; j < NE; j++) for (let c = 0; c < (j === 0 || j === NE - 1 ? 1 : n); c++) { const [i, g] = RING[c], p = point(j, i); p[0] *= g; if (j === 0 || j === NE - 1) p[0] = p[2] = 0; bare.push(p); shove(H, p[0], p[1], p[2], _o); pos.push(p[0] + _o[0], p[1] + _o[1], p[2] + _o[2]); nose.push(_o[3]); }
  for (let j = 0; j < NE - 1; j++) for (let c = 0; c < n; c++) { const a = at(j, c), b = at(j, c + 1), d = at(j + 1, c), e = at(j + 1, c + 1); if (j === 0) idx.push(a, e, d); else if (j === NE - 2) idx.push(a, b, d); else if (c < NA - 1) idx.push(a, b, e, a, e, d); else idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal, v = new THREE.Vector3(), e = new THREE.Vector3(), flat = [];
  // a drawn face wants one clean line between light and shade, not a patch for every bump: its front takes most of its normals from an egg. The nose
  // and what is under the jaw keep their own, so they have a side in the light and a side in the shade
  for (let i = 0; i < bare.length; i++) { const [x, y, z] = bare[i]; v.fromBufferAttribute(N, i); const k = clamp((z - 0.005) / 0.03, 0, 1) * 0.9 * (1 - 0.8 * nose[i]) * (1 - 0.55 * sst(0.25, 0.75, -v.y)); e.set(x / 0.0088, (y - 1.612) / 0.03, (z + 0.01) / 0.0125).normalize(); v.lerp(e, k).normalize(); N.setXYZ(i, v.x, v.y, v.z); flat.push(0.5 * nose[i]); }
  // the mask
  const [X0, Y0, M] = FIELD, off = PLATE[as] ? 0.0062 : 0.0014, mp = [], mn = [], mu = [], mi = [], to = new Map(), put = (i) => { if (to.has(i)) return to.get(i); const k = mp.length / 3; to.set(i, k); const a = N.getX(i), b = N.getY(i), c = N.getZ(i); mp.push(pos[i * 3] + a * off, pos[i * 3 + 1] + b * off - 1.52, pos[i * 3 + 2] + c * off); mn.push(a, b, c); mu.push((bare[i][0] - X0) / M, Math.min(0.996, (bare[i][1] - Y0) / M)); return k; };
  const near = (i) => i > 0 && i < 1 + (NE - 2) * n && RING[(i - 1) % n][0] <= SIDE; for (let t = 0; t < idx.length; t += 3) { const q = [idx[t], idx[t + 1], idx[t + 2]]; if (q.every((i) => near(i) && (bare[i][1] > 1.55 || N.getY(i) > -0.82))) mi.push(...q.map(put)); }
  const mask = new THREE.BufferGeometry(); mask.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mask.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3)); mask.setAttribute('uv', new THREE.Float32BufferAttribute(mu, 2)); mask.setIndex(mi); mask.userData.shared = true;
  // the ears, moved with the cheek they are on
  const E = ears(kit), n0 = bare.length, all = Array.from(N.array); for (let i = 0; i < E.p.length; i++) { shift(id, v.set(...E.p[i])); pos.push(v.x, v.y, v.z); all.push(...E.n[i]); flat.push(0); } for (const i of E.i) idx.push(n0 + i);
  const total = pos.length / 3, like = (name, Kind, size) => { const A = kit.attributes[name], q = new Kind(total * size); for (let i = 0; i < total; i++) for (let k = 0; k < size; k++) q[i * size + k] = A ? A.array[k] : 0; return q; };
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(all, 3)); out.setAttribute('aFlat', new THREE.Float32BufferAttribute(flat, 1)); out.setIndex(idx);
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(like('skinIndex', Uint16Array, 4), 4)); out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(like('skinWeight', Float32Array, 4), 4)); out.setAttribute('aLoose', new THREE.Float32BufferAttribute(like('aLoose', Float32Array, 3), 3)); out.userData.shared = true;
  const done = { skin: out, mask, plate: PLATE[as] ? plateOf(H, PLATE[as], kit) : null }; HEADS.set(as, done); return done;
}
// a mask of white porcelain over the whole face, cast from the face under it: [how far up it goes, how far down, how far round], in degrees. Its rim turns in
const PLATE = { pell: [34, -57, 62], rue: [38, -58, 66] };
function plateOf(H, [top, low, round], kit) {
  const nu = 26, nv = 26, pos = [], nor = [], idx = [], at = (u, v, off) => { const w = Math.min(1, Math.abs(v) ** 3.4), a = u * round * Math.sqrt(Math.max(0.02, 1 - w * (v > 0 ? 0.62 : 0.86))), e = (v > 0 ? top : -low) * v * (1 - 0.1 * u * u * Math.abs(v)), r = skin(Math.abs(a), e), q = r * Math.cos(e * D), x = q * Math.sin(a * D), y = CY + r * Math.sin(e * D), z = q * Math.cos(a * D); shove(H, x, y, z, _o); const p = new THREE.Vector3(x + _o[0], y + _o[1], z + _o[2]); return p.addScaledVector(new THREE.Vector3(x * 1.1, (y - 1.6) * 0.8, z).normalize(), off); };
  const line = (n) => Array.from({ length: n + 1 }, (_, i) => -1 + 2 * i / n), U = [-1, ...line(nu), 1], W = [-1, ...line(nv), 1], n = U.length;
  W.forEach((v, j) => U.forEach((u, i) => { const rim = i === 0 || j === 0 || i === n - 1 || j === W.length - 1, p = at(u, v, rim ? -0.004 : 0.0048); pos.push(p.x, p.y, p.z); })); for (let j = 0; j < W.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const total = pos.length / 3, all = (name, Kind, size, B) => { const A = kit.attributes[name], q = new Kind(total * size); for (let i = 0; i < q.length; i++) q[i] = A ? A.array[i % size] : 0; g.setAttribute(name, new B(q, size)); };
  // shaded as one smooth shell, but for the nose
  const N = g.attributes.normal, e = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < total; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], c = Math.exp(-((x / 0.013) ** 2)) * bell(y - 1.578, 0.016); e.set(x / 0.0088, (y - 1.612) / 0.03, (z + 0.01) / 0.0125).normalize(); v.fromBufferAttribute(N, i).lerp(e, 0.88 * (1 - 0.85 * c)).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  const get = (j, i, o) => o.set(pos[(j * n + i) * 3], pos[(j * n + i) * 3 + 1], pos[(j * n + i) * 3 + 2]); W.forEach((_, j) => U.forEach((_, i) => { if (i && j && i < n - 1 && j < W.length - 1) return; const J = clamp(j, 1, W.length - 2), I = clamp(i, 1, n - 2); get(J, I, v).sub(get(clamp(j, 3, W.length - 4), clamp(i, 3, n - 4), e)).normalize(); N.setXYZ(j * n + i, v.x, v.y, v.z); }));
  all('skinIndex', Uint16Array, 4, THREE.Uint16BufferAttribute); all('skinWeight', Float32Array, 4, THREE.Float32BufferAttribute); all('aLoose', Float32Array, 3, THREE.Float32BufferAttribute); all('aFlat', Float32Array, 1, THREE.Float32BufferAttribute); g.userData.shared = true; return g;
}
