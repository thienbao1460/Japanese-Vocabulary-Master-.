import { KanjiEntry } from '../types';

export const KANJI_LIBRARY: KanjiEntry[] = [
  // N5
  {
    char: '日', jlpt: 'N5', hanViet: 'NHẬT', meaningVi: 'Mặt trời, ngày', meaningEn: 'Sun, day',
    onyomi: ['ニチ', 'ジツ'], kunyomi: ['ひ', '-び', '-か'], strokeCount: 4,
    radical: '日', radicalMeaning: 'Bộ Nhật (mặt trời)', similar: ['目', '白', '田'],
    examples: [
      { word: '日本', reading: 'にほん', meaning: 'Nhật Bản' },
      { word: '今日', reading: 'きょう', meaning: 'Hôm nay' },
      { word: '毎日', reading: 'まいにち', meaning: 'Mỗi ngày' },
    ],
    sentence: { jp: '毎日日本語を勉強します。', reading: 'まいにち にほんごを べんきょうします。', vi: 'Tôi học tiếng Nhật mỗi ngày.' },
  },
  {
    char: '月', jlpt: 'N5', hanViet: 'NGUYỆT', meaningVi: 'Mặt trăng, tháng', meaningEn: 'Moon, month',
    onyomi: ['ゲツ', 'ガツ'], kunyomi: ['つき'], strokeCount: 4,
    radical: '月', radicalMeaning: 'Bộ Nguyệt (mặt trăng)', similar: ['目', '用', '円'],
    examples: [
      { word: '月曜日', reading: 'げつようび', meaning: 'Thứ Hai' },
      { word: '来月', reading: 'らいげつ', meaning: 'Tháng sau' },
      { word: '一月', reading: 'いちがつ', meaning: 'Tháng Một' },
    ],
    sentence: { jp: '今月はとても忙しいです。', reading: 'こんげつは とても いそがしいです。', vi: 'Tháng này rất bận rộn.' },
  },
  {
    char: '学', jlpt: 'N5', hanViet: 'HỌC', meaningVi: 'Học tập, khoa học', meaningEn: 'Study, learning',
    onyomi: ['ガク'], kunyomi: ['まな.ぶ'], strokeCount: 8,
    radical: '子', radicalMeaning: 'Bộ Tử (con trẻ)', similar: ['字', '覚', '栄'],
    examples: [
      { word: '学生', reading: 'がくせい', meaning: 'Học sinh, sinh viên' },
      { word: '学校', reading: 'がっこう', meaning: 'Trường học' },
      { word: '大学', reading: 'だいがく', meaning: 'Đại học' },
    ],
    sentence: { jp: '私は大学生です。', reading: 'わたしは だいがくせいです。', vi: 'Tôi là sinh viên đại học.' },
  },
  {
    char: '生', jlpt: 'N5', hanViet: 'SINH', meaningVi: 'Sống, sinh ra, tươi', meaningEn: 'Life, birth, raw',
    onyomi: ['セイ', 'ショウ'], kunyomi: ['い.きる', 'う.まれる', 'なま'], strokeCount: 5,
    radical: '生', radicalMeaning: 'Bộ Sinh (sinh sôi)', similar: ['主', '王', '牛'],
    examples: [
      { word: '先生', reading: 'せんせい', meaning: 'Giáo viên' },
      { word: '生活', reading: 'せいかつ', meaning: 'Đời sống, sinh hoạt' },
      { word: '誕生日', reading: 'たんじょうび', meaning: 'Ngày sinh nhật' },
    ],
    sentence: { jp: '先生は親切です。', reading: 'せんせいは しんせつです。', vi: 'Giáo viên rất tốt bụng.' },
  },
  {
    char: '山', jlpt: 'N5', hanViet: 'SƠN', meaningVi: 'Ngọn núi', meaningEn: 'Mountain',
    onyomi: ['サン'], kunyomi: ['やま'], strokeCount: 3,
    radical: '山', radicalMeaning: 'Bộ Sơn (núi)', similar: ['出', '川', '岩'],
    examples: [
      { word: '富士山', reading: 'ふじさん', meaning: 'Núi Phú Sĩ' },
      { word: '登山', reading: 'とざん', meaning: 'Leo núi' },
      { word: '火山', reading: 'かざん', meaning: 'Núi lửa' },
    ],
    sentence: { jp: 'あそこに高い山があります。', reading: 'あそこに たかい やまが あります。', vi: 'Ở đằng kia có một ngọn núi cao.' },
  },
  {
    char: '水', jlpt: 'N5', hanViet: 'THỦY', meaningVi: 'Nước', meaningEn: 'Water',
    onyomi: ['スイ'], kunyomi: ['みず'], strokeCount: 4,
    radical: '水', radicalMeaning: 'Bộ Thủy (nước)', similar: ['氷', '永', '木'],
    examples: [
      { word: '水曜日', reading: 'すいようび', meaning: 'Thứ Tư' },
      { word: '飲み水', reading: 'のみみず', meaning: 'Nước uống' },
      { word: '水泳', reading: 'すいえい', meaning: 'Bơi lội' },
    ],
    sentence: { jp: 'お水をください。', reading: 'おみずを ください。', vi: 'Cho tôi xin một cốc nước.' },
  },
  {
    char: '人', jlpt: 'N5', hanViet: 'NHÂN', meaningVi: 'Người, con người', meaningEn: 'Person',
    onyomi: ['ジン', 'ニン'], kunyomi: ['ひと'], strokeCount: 2,
    radical: '人', radicalMeaning: 'Bộ Nhân (người)', similar: ['入', '八', '大'],
    examples: [
      { word: '日本人', reading: 'にほんじん', meaning: 'Người Nhật' },
      { word: '一人', reading: 'ひとり', meaning: 'Một người' },
      { word: '大人', reading: 'おとな', meaning: 'Người lớn' },
    ],
    sentence: { jp: 'あの人は誰ですか。', reading: 'あのひとは だれですか。', vi: 'Người kia là ai vậy?' },
  },
  {
    char: '食', jlpt: 'N5', hanViet: 'THỰC', meaningVi: 'Ăn, thức ăn', meaningEn: 'Eat, food',
    onyomi: ['ショク'], kunyomi: ['た.べる', 'く.う'], strokeCount: 9,
    radical: '食', radicalMeaning: 'Bộ Thực (ăn uống)', similar: ['良', '飲', '飯'],
    examples: [
      { word: '食べる', reading: 'たべる', meaning: 'Ăn' },
      { word: '食事', reading: 'しょくじ', meaning: 'Bữa ăn' },
      { word: '食堂', reading: 'しょくどう', meaning: 'Nhà ăn' },
    ],
    sentence: { jp: '朝ご飯を食べました。', reading: 'あさごはんを たべました。', vi: 'Tôi đã ăn sáng rồi.' },
  },

  // N4
  {
    char: '勉', jlpt: 'N4', hanViet: 'MIỄN', meaningVi: 'Cố gắng, chăm chỉ', meaningEn: 'Exertion, diligence',
    onyomi: ['ベン'], kunyomi: ['つと.める'], strokeCount: 10,
    radical: '力', radicalMeaning: 'Bộ Lực (sức mạnh)', similar: ['免', '動', '働'],
    examples: [
      { word: '勉強', reading: 'べんきょう', meaning: 'Học tập' },
      { word: '勤勉', reading: 'きんべん', meaning: 'Cần cù' },
    ],
    sentence: { jp: '図書館で勉強します。', reading: 'としょかんで べんきょうします。', vi: 'Tôi học bài ở thư viện.' },
  },
  {
    char: '旅', jlpt: 'N4', hanViet: 'LỮ', meaningVi: 'Du lịch, chuyến đi', meaningEn: 'Trip, travel',
    onyomi: ['リョ'], kunyomi: ['たび'], strokeCount: 10,
    radical: '方', radicalMeaning: 'Bộ Phương (phương hướng)', similar: ['族', '放', '施'],
    examples: [
      { word: '旅行', reading: 'りょこう', meaning: 'Chuyến du lịch' },
      { word: '旅館', reading: 'りょかん', meaning: 'Lữ quán (nhà trọ kiểu Nhật)' },
    ],
    sentence: { jp: '夏休みに京都へ旅行します。', reading: 'なつやすみに きょうとへ りょこうします。', vi: 'Kỳ nghỉ hè tôi sẽ đi du lịch Kyoto.' },
  },
  {
    char: '運', jlpt: 'N4', hanViet: 'VẬN', meaningVi: 'Vận chuyển, may mắn', meaningEn: 'Carry, luck, move',
    onyomi: ['ウン'], kunyomi: ['はこ.ぶ'], strokeCount: 12,
    radical: '辶', radicalMeaning: 'Bộ Sước (đi lại)', similar: ['連', '達', '違'],
    examples: [
      { word: '運動', reading: 'うんどう', meaning: 'Vận động, thể thao' },
      { word: '運転', reading: 'うんてん', meaning: 'Lái xe' },
      { word: '幸運', reading: 'こううん', meaning: 'May mắn' },
    ],
    sentence: { jp: '毎日軽く運動しています。', reading: 'まいにち かるく うんどうしています。', vi: 'Tôi tập thể dục nhẹ nhàng mỗi ngày.' },
  },
  {
    char: '心', jlpt: 'N4', hanViet: 'TÂM', meaningVi: 'Trái tim, tấm lòng', meaningEn: 'Heart, mind',
    onyomi: ['シン'], kunyomi: ['こころ'], strokeCount: 4,
    radical: '心', radicalMeaning: 'Bộ Tâm (tấm lòng)', similar: ['必', '念', '忘'],
    examples: [
      { word: '安心', reading: 'あんしん', meaning: 'Yên tâm' },
      { word: '心配', reading: 'しんぱい', meaning: 'Lo lắng' },
      { word: '中心', reading: 'ちゅうしん', meaning: 'Trung tâm' },
    ],
    sentence: { jp: '合格できて安心しました。', reading: 'ごうかくできて あんしんしました。', vi: 'Tôi đã yên tâm vì đỗ kỳ thi.' },
  },

  // N3
  {
    char: '希', jlpt: 'N3', hanViet: 'HI', meaningVi: 'Hy vọng, hiếm có', meaningEn: 'Hope, rare',
    onyomi: ['キ', 'ケ'], kunyomi: ['まれ'], strokeCount: 7,
    radical: '巾', radicalMeaning: 'Bộ Cân (khăn)', similar: ['布', '市', '帯'],
    examples: [
      { word: '希望', reading: 'きぼう', meaning: 'Hy vọng, nguyện vọng' },
      { word: '希少', reading: 'きしょう', meaning: 'Quý hiếm' },
    ],
    sentence: { jp: '将来の希望を話しました。', reading: 'しょうらいの きぼうを はなしました。', vi: 'Tôi đã chia sẻ hy vọng về tương lai.' },
  },
  {
    char: '続', jlpt: 'N3', hanViet: 'TỤC', meaningVi: 'Tiếp tục, nối tiếp', meaningEn: 'Continue',
    onyomi: ['ゾク'], kunyomi: ['つづ.く', 'つづ.ける'], strokeCount: 13,
    radical: '糸', radicalMeaning: 'Bộ Mịch (sợi tơ)', similar: ['読', '売', '結'],
    examples: [
      { word: '続ける', reading: 'つづける', meaning: 'Tiếp tục làm gì' },
      { word: '連続', reading: 'れんぞく', meaning: 'Liên tục' },
    ],
    sentence: { jp: '毎日少しずつ続けることが大切です。', reading: 'まいにち すこしずつ つづけることが たいせつです。', vi: 'Điều quan trọng là tiếp tục từng chút mỗi ngày.' },
  },
  {
    char: '慣', jlpt: 'N3', hanViet: 'QUÁN', meaningVi: 'Quen thuộc, tập quán', meaningEn: 'Accustomed, habit',
    onyomi: ['カン'], kunyomi: ['な.れる', 'な.らす'], strokeCount: 14,
    radical: '忄', radicalMeaning: 'Bộ Tâm đứng', similar: ['貫', '慎', '惜'],
    examples: [
      { word: '習慣', reading: 'しゅうかん', meaning: 'Thói quen' },
      { word: '慣れる', reading: 'なれる', meaning: 'Quen với' },
    ],
    sentence: { jp: '日本の生活にようやく慣れました。', reading: 'にほんの せいかつに ようやく なれました。', vi: 'Cuối cùng tôi cũng đã quen với cuộc sống ở Nhật.' },
  },

  // N2
  {
    char: '挑', jlpt: 'N2', hanViet: 'KHIÊU', meaningVi: 'Thách thức, thử sức', meaningEn: 'Challenge',
    onyomi: ['チョウ'], kunyomi: ['いど.む'], strokeCount: 9,
    radical: '扌', radicalMeaning: 'Bộ Thủ (tay)', similar: ['逃', '跳', '桃'],
    examples: [
      { word: '挑戦', reading: 'ちょうせん', meaning: 'Thử thách' },
      { word: '挑発', reading: 'ちょうはつ', meaning: 'Khiêu khích' },
    ],
    sentence: { jp: '今年こそN2に挑戦します。', reading: 'ことしこそ エヌにに ちょうせんします。', vi: 'Năm nay tôi nhất định sẽ thử sức với N2.' },
  },
  {
    char: '環', jlpt: 'N2', hanViet: 'HOÀN', meaningVi: 'Vòng tròn, môi trường', meaningEn: 'Ring, environment',
    onyomi: ['カン'], kunyomi: ['わ'], strokeCount: 17,
    radical: '王', radicalMeaning: 'Bộ Ngọc', similar: ['還', '園', '鏡'],
    examples: [
      { word: '環境', reading: 'かんきょう', meaning: 'Môi trường' },
      { word: '循環', reading: 'じゅんかん', meaning: 'Tuần hoàn' },
    ],
    sentence: { jp: '学習環境を整えることは重要です。', reading: 'がくしゅうかんきょうを ととのえることは じゅうようです。', vi: 'Chuẩn bị môi trường học tập tốt là rất quan trọng.' },
  },

  // N1
  {
    char: '雅', jlpt: 'N1', hanViet: 'NHÃ', meaningVi: 'Thanh nhã, tinh tế', meaningEn: 'Graceful, elegant',
    onyomi: ['ガ'], kunyomi: ['みや.び'], strokeCount: 13,
    radical: '隹', radicalMeaning: 'Bộ Chuy (chim đuôi ngắn)', similar: ['稚', '難', '維'],
    examples: [
      { word: '優雅', reading: 'ゆうが', meaning: 'Tao nhã, thanh lịch' },
      { word: '風雅', reading: 'ふうが', meaning: 'Phong nhã' },
    ],
    sentence: { jp: '京都には優雅な伝統文化が残っています。', reading: 'きょうとには ゆうがな でんとうぶんかが のこっています。', vi: 'Kyoto vẫn lưu giữ nền văn hóa truyền thống tao nhã.' },
  },
  {
    char: '緻', jlpt: 'N1', hanViet: 'TRÍ', meaningVi: 'Tinh xảo, tỉ mỉ', meaningEn: 'Fine, intricate',
    onyomi: ['チ'], kunyomi: ['こま.かい'], strokeCount: 16,
    radical: '糸', radicalMeaning: 'Bộ Mịch (sợi tơ)', similar: ['致', '繊', '縫'],
    examples: [
      { word: '緻密', reading: 'ちみつ', meaning: 'Tỉ mỉ, chính xác cao' },
      { word: '精緻', reading: 'せいち', meaning: 'Tinh xảo' },
    ],
    sentence: { jp: '彼の計画はとても緻密に作られている。', reading: 'かれの けいかくは とても ちみつに つくられている。', vi: 'Kế hoạch của anh ấy được xây dựng rất tỉ mỉ.' },
  },
];
