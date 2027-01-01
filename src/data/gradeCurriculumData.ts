import { ThcsGrade } from '../types';

export interface GradeLessonWord {
  id: string;
  japanese: string;
  hiragana: string;
  romaji: string;
  meaningVi: string;
  meaningEn: string;
  exampleJp: string;
  exampleVi: string;
}

export interface GradeLesson {
  id: string;
  grade: ThcsGrade;
  lessonNumber: number;
  title: string;
  topic: string;
  words: GradeLessonWord[]; // Exactly 10 words per lesson
}

export interface GradeReferenceSourcePart {
  part: string;
  source: string;
}

export interface GradeReferenceSourceInfo {
  shortName: string;
  level: string;
  parts: GradeReferenceSourcePart[];
  disclaimer: string;
}

export const GRADE_REFERENCE_SOURCE_BY_GRADE: Record<ThcsGrade, GradeReferenceSourceInfo> = {
  6: {
    shortName: 'Biên soạn nội bộ (tương đương JLPT N5 nhập môn)',
    level: 'Nhập môn / JLPT N5',
    parts: [
      {
        part: 'Bài 1 · Chào hỏi hằng ngày (あいさつ)',
        source: 'Tự biên soạn theo chủ đề giao tiếp cơ bản hằng ngày (cấp độ nhập môn / tương đương JLPT N5).',
      },
      {
        part: 'Bài 2 · Trường học & Đồ dùng (がっこう)',
        source: 'Tự biên soạn theo chủ đề học đường cơ bản (cấp độ nhập môn / tương đương JLPT N5).',
      },
    ],
    disclaimer:
      'Lưu ý: Các bài trên là từ vựng tham khảo được biên soạn trực tiếp trong ứng dụng, không trích xuất nguyên văn từ sách giáo khoa của Bộ GD&ĐT.',
  },
  7: {
    shortName: 'Biên soạn nội bộ (tương đương JLPT N5 cơ bản)',
    level: 'Sơ cấp / JLPT N5',
    parts: [
      {
        part: 'Bài 1 · Gia đình & Người thân (かぞく)',
        source: 'Tự biên soạn theo chủ đề gia đình cơ bản (cấp độ sơ cấp / tương đương JLPT N5).',
      },
      {
        part: 'Bài 2 · Ăn uống & Sinh hoạt (たべもの)',
        source: 'Tự biên soạn theo chủ đề ẩm thực & sinh hoạt hằng ngày (cấp độ sơ cấp / tương đương JLPT N5).',
      },
    ],
    disclaimer:
      'Lưu ý: Các bài trên là từ vựng tham khảo được biên soạn trực tiếp trong ứng dụng, không trích xuất nguyên văn từ sách giáo khoa của Bộ GD&ĐT.',
  },
  8: {
    shortName: 'Biên soạn nội bộ (tương đương JLPT N5 mở rộng)',
    level: 'Sơ cấp / JLPT N5',
    parts: [
      {
        part: 'Bài 1 · Sở thích & Thời gian rảnh (しゅみ)',
        source: 'Tự biên soạn theo chủ đề sở thích & sinh hoạt ngoại khóa (cấp độ sơ cấp / tương đương JLPT N5).',
      },
      {
        part: 'Bài 2 · Thời tiết & Mùa trong năm (きせつ)',
        source: 'Tự biên soạn theo chủ đề thiên nhiên, thời tiết & 4 mùa (cấp độ sơ cấp / tương đương JLPT N5).',
      },
    ],
    disclaimer:
      'Lưu ý: Các bài trên là từ vựng tham khảo được biên soạn trực tiếp trong ứng dụng, không trích xuất nguyên văn từ sách giáo khoa của Bộ GD&ĐT.',
  },
  9: {
    shortName: 'Biên soạn nội bộ (tương đương JLPT N5–N4)',
    level: 'JLPT N5–N4',
    parts: [
      {
        part: 'Bài 1 · Mục tiêu & Tương lai (しょうらい)',
        source: 'Tự biên soạn theo chủ đề định hướng nghề nghiệp & học tập (cấp độ sơ cấp nâng cao / tương đương JLPT N5–N4).',
      },
      {
        part: 'Bài 2 · Xã hội & Môi trường (かんきょう)',
        source: 'Tự biên soạn theo chủ đề đời sống xã hội & môi trường (cấp độ sơ cấp nâng cao / tương đương JLPT N5–N4).',
      },
    ],
    disclaimer:
      'Lưu ý: Các bài trên là từ vựng tham khảo được biên soạn trực tiếp trong ứng dụng, không trích xuất nguyên văn từ sách giáo khoa của Bộ GD&ĐT.',
  },
};

export const GRADE_REFERENCE_LESSONS: GradeLesson[] = [
  // ================= LỚP 6 =================
  {
    id: 'g6_l1',
    grade: 6,
    lessonNumber: 1,
    title: 'Bài 1: Chào hỏi hằng ngày (あいさつ)',
    topic: 'Giao tiếp cơ bản',
    words: [
      { id: 'g6_1_01', japanese: 'おはよう', hiragana: 'おはよう', romaji: 'ohayou', meaningVi: 'Chào buổi sáng (thân mật)', meaningEn: 'Good morning', exampleJp: 'おはよう、元気ですか。', exampleVi: 'Chào buổi sáng, bạn khỏe không?' },
      { id: 'g6_1_02', japanese: 'こんにちは', hiragana: 'こんにちは', romaji: 'konnichiwa', meaningVi: 'Xin chào (ban ngày)', meaningEn: 'Hello', exampleJp: '先生、こんにちは。', exampleVi: 'Em chào thầy/cô ạ.' },
      { id: 'g6_1_03', japanese: 'こんばんは', hiragana: 'こんばんは', romaji: 'konbanwa', meaningVi: 'Chào buổi tối', meaningEn: 'Good evening', exampleJp: 'みなさん、こんばんは。', exampleVi: 'Chào buổi tối mọi người.' },
      { id: 'g6_1_04', japanese: 'さようなら', hiragana: 'さようなら', romaji: 'sayounara', meaningVi: 'Tạm biệt', meaningEn: 'Goodbye', exampleJp: 'またあした、さようなら。', exampleVi: 'Hẹn ngày mai nhé, tạm biệt.' },
      { id: 'g6_1_05', japanese: 'ありがとう', hiragana: 'ありがとう', romaji: 'arigatou', meaningVi: 'Cảm ơn', meaningEn: 'Thank you', exampleJp: 'てつだってくれて ありがとう。', exampleVi: 'Cảm ơn bạn đã giúp mình.' },
      { id: 'g6_1_06', japanese: 'すみません', hiragana: 'すみません', romaji: 'sumimasen', meaningVi: 'Xin lỗi / làm phiền', meaningEn: 'Excuse me / Sorry', exampleJp: 'すみません、いま何時ですか。', exampleVi: 'Xin lỗi, bây giờ là mấy giờ ạ?' },
      { id: 'g6_1_07', japanese: 'おやすみなさい', hiragana: 'おやすみなさい', romaji: 'oyasuminasai', meaningVi: 'Chúc ngủ ngon', meaningEn: 'Good night', exampleJp: 'お母さん、おやすみなさい。', exampleVi: 'Mẹ ơi, con chúc mẹ ngủ ngon.' },
      { id: 'g6_1_08', japanese: 'はじめまして', hiragana: 'はじめまして', romaji: 'hajimemashite', meaningVi: 'Rất vui được gặp lần đầu', meaningEn: 'Nice to meet you', exampleJp: 'はじめまして、ナムです。', exampleVi: 'Rất vui được gặp bạn, mình là Nam.' },
      { id: 'g6_1_09', japanese: 'はい', hiragana: 'はい', romaji: 'hai', meaningVi: 'Vâng / có', meaningEn: 'Yes', exampleJp: 'はい、わかりました。', exampleVi: 'Vâng, em hiểu rồi ạ.' },
      { id: 'g6_1_10', japanese: 'いいえ', hiragana: 'いいえ', romaji: 'iie', meaningVi: 'Không / không có gì', meaningEn: 'No', exampleJp: 'いいえ、ちがいます。', exampleVi: 'Không, không phải đâu.' },
    ],
  },
  {
    id: 'g6_l2',
    grade: 6,
    lessonNumber: 2,
    title: 'Bài 2: Trường học & Đồ dùng (がっこう)',
    topic: 'Học đường',
    words: [
      { id: 'g6_2_01', japanese: '学校', hiragana: 'がっこう', romaji: 'gakkou', meaningVi: 'Trường học', meaningEn: 'School', exampleJp: '学校へ行きます。', exampleVi: 'Tôi đi đến trường.' },
      { id: 'g6_2_02', japanese: '先生', hiragana: 'せんせい', romaji: 'sensei', meaningVi: 'Giáo viên', meaningEn: 'Teacher', exampleJp: '先生は やさしいです。', exampleVi: 'Cô giáo rất hiền.' },
      { id: 'g6_2_03', japanese: '生徒', hiragana: 'せいと', romaji: 'seito', meaningVi: 'Học sinh THCS/THPT', meaningEn: 'Student (pupil)', exampleJp: '私は中学生の生徒です。', exampleVi: 'Em là học sinh cấp hai.' },
      { id: 'g6_2_04', japanese: '教室', hiragana: 'きょうしつ', romaji: 'kyoushitsu', meaningVi: 'Phòng học', meaningEn: 'Classroom', exampleJp: '教室は きれいです。', exampleVi: 'Phòng học rất sạch đẹp.' },
      { id: 'g6_2_05', japanese: '本', hiragana: 'ほん', romaji: 'hon', meaningVi: 'Quyển sách', meaningEn: 'Book', exampleJp: '日本語の本を読みます。', exampleVi: 'Tôi đọc sách tiếng Nhật.' },
      { id: 'g6_2_06', japanese: '鉛筆', hiragana: 'えんぴつ', romaji: 'enpitsu', meaningVi: 'Bút chì', meaningEn: 'Pencil', exampleJp: 'これは 私の鉛筆です。', exampleVi: 'Đây là bút chì của tôi.' },
      { id: 'g6_2_07', japanese: 'ノート', hiragana: 'ノート', romaji: 'nooto', meaningVi: 'Quyển vở', meaningEn: 'Notebook', exampleJp: 'ノートに 書きます。', exampleVi: 'Tôi viết vào vở.' },
      { id: 'g6_2_08', japanese: '机', hiragana: 'つくえ', romaji: 'tsukue', meaningVi: 'Cái bàn', meaningEn: 'Desk', exampleJp: '机の上に かばんがあります。', exampleVi: 'Trên bàn có cái cặp.' },
      { id: 'g6_2_09', japanese: '椅子', hiragana: 'いす', romaji: 'isu', meaningVi: 'Cái ghế', meaningEn: 'Chair', exampleJp: '椅子に すわります。', exampleVi: 'Tôi ngồi xuống ghế.' },
      { id: 'g6_2_10', japanese: '友達', hiragana: 'ともだち', romaji: 'tomodachi', meaningVi: 'Bạn bè', meaningEn: 'Friend', exampleJp: '友達と あそびます。', exampleVi: 'Tôi chơi cùng bạn bè.' },
    ],
  },

  // ================= LỚP 7 =================
  {
    id: 'g7_l1',
    grade: 7,
    lessonNumber: 1,
    title: 'Bài 1: Gia đình & Người thân (かぞく)',
    topic: 'Gia đình',
    words: [
      { id: 'g7_1_01', japanese: '家族', hiragana: 'かぞく', romaji: 'kazoku', meaningVi: 'Gia đình', meaningEn: 'Family', exampleJp: '家族は 五人です。', exampleVi: 'Gia đình tôi có 5 người.' },
      { id: 'g7_1_02', japanese: '父', hiragana: 'ちち', romaji: 'chichi', meaningVi: 'Bố (của mình)', meaningEn: 'My father', exampleJp: '父は 会社員です。', exampleVi: 'Bố tôi là nhân viên công ty.' },
      { id: 'g7_1_03', japanese: '母', hiragana: 'はは', romaji: 'haha', meaningVi: 'Mẹ (của mình)', meaningEn: 'My mother', exampleJp: '母の料理は おいしいです。', exampleVi: 'Món mẹ nấu rất ngon.' },
      { id: 'g7_1_04', japanese: '兄', hiragana: 'あに', romaji: 'ani', meaningVi: 'Anh trai (của mình)', meaningEn: 'Older brother', exampleJp: '兄は 高校生です。', exampleVi: 'Anh trai tôi là học sinh cấp 3.' },
      { id: 'g7_1_05', japanese: '姉', hiragana: 'あね', romaji: 'ane', meaningVi: 'Chị gái (của mình)', meaningEn: 'Older sister', exampleJp: '姉は 音楽が 好きです。', exampleVi: 'Chị gái tôi thích âm nhạc.' },
      { id: 'g7_1_06', japanese: '弟', hiragana: 'おとうと', romaji: 'otouto', meaningVi: 'Em trai (của mình)', meaningEn: 'Younger brother', exampleJp: '弟は 小学生です。', exampleVi: 'Em trai tôi là học sinh tiểu học.' },
      { id: 'g7_1_07', japanese: '妹', hiragana: 'いもうと', romaji: 'imouto', meaningVi: 'Em gái (của mình)', meaningEn: 'Younger sister', exampleJp: '妹は かわいいです。', exampleVi: 'Em gái tôi rất dễ thương.' },
      { id: 'g7_1_08', japanese: '祖父', hiragana: 'そふ', romaji: 'sofu', meaningVi: 'Ông (của mình)', meaningEn: 'Grandfather', exampleJp: '祖父は 毎日 さんぽします。', exampleVi: 'Ông tôi đi dạo mỗi ngày.' },
      { id: 'g7_1_09', japanese: '祖母', hiragana: 'そぼ', romaji: 'sobo', meaningVi: 'Bà (của mình)', meaningEn: 'Grandmother', exampleJp: '祖母は とても 元気です。', exampleVi: 'Bà tôi rất khỏe mạnh.' },
      { id: 'g7_1_10', japanese: '家', hiragana: 'いえ', romaji: 'ie', meaningVi: 'Ngôi nhà', meaningEn: 'House / Home', exampleJp: '私の家は 駅の近くです。', exampleVi: 'Nhà tôi ở gần nhà ga.' },
    ],
  },
  {
    id: 'g7_l2',
    grade: 7,
    lessonNumber: 2,
    title: 'Bài 2: Ăn uống & Sinh hoạt (たべもの)',
    topic: 'Đời sống',
    words: [
      { id: 'g7_2_01', japanese: '朝ご飯', hiragana: 'あさごはん', romaji: 'asagohan', meaningVi: 'Bữa sáng', meaningEn: 'Breakfast', exampleJp: '七時に 朝ご飯を食べます。', exampleVi: 'Tôi ăn sáng lúc 7 giờ.' },
      { id: 'g7_2_02', japanese: '昼ご飯', hiragana: 'ひるごはん', romaji: 'hirugohan', meaningVi: 'Bữa trưa', meaningEn: 'Lunch', exampleJp: '学校で 昼ご飯を食べました。', exampleVi: 'Tôi đã ăn trưa ở trường.' },
      { id: 'g7_2_03', japanese: '晩ご飯', hiragana: 'ばんごはん', romaji: 'bangohan', meaningVi: 'Bữa tối', meaningEn: 'Dinner', exampleJp: '家族と 晩ご飯を食べます。', exampleVi: 'Tôi ăn tối cùng gia đình.' },
      { id: 'g7_2_04', japanese: '水', hiragana: 'みず', romaji: 'mizu', meaningVi: 'Nước uống', meaningEn: 'Water', exampleJp: '冷たい水を 飲みます。', exampleVi: 'Tôi uống nước lạnh.' },
      { id: 'g7_2_05', japanese: '牛乳', hiragana: 'ぎゅうにゅう', romaji: 'gyuunyuu', meaningVi: 'Sữa bò', meaningEn: 'Milk', exampleJp: '毎朝 牛乳を飲みます。', exampleVi: 'Sáng nào tôi cũng uống sữa.' },
      { id: 'g7_2_06', japanese: '野菜', hiragana: 'やさい', romaji: 'yasai', meaningVi: 'Rau củ', meaningEn: 'Vegetables', exampleJp: '野菜を たくさん食べましょう。', exampleVi: 'Hãy ăn thật nhiều rau củ nhé.' },
      { id: 'g7_2_07', japanese: '果物', hiragana: 'くだもの', romaji: 'kudamono', meaningVi: 'Trái cây', meaningEn: 'Fruit', exampleJp: '好きな果物は りんごです。', exampleVi: 'Trái cây tôi thích là táo.' },
      { id: 'g7_2_08', japanese: '魚', hiragana: 'さかな', romaji: 'sakana', meaningVi: 'Con cá', meaningEn: 'Fish', exampleJp: '父は 魚が好きです。', exampleVi: 'Bố tôi thích ăn cá.' },
      { id: 'g7_2_09', japanese: '肉', hiragana: 'にく', romaji: 'niku', meaningVi: 'Thịt', meaningEn: 'Meat', exampleJp: '今日は 肉を買いました。', exampleVi: 'Hôm nay tôi đã mua thịt.' },
      { id: 'g7_2_10', japanese: 'お茶', hiragana: 'おちゃ', romaji: 'ocha', meaningVi: 'Trà xanh', meaningEn: 'Green tea', exampleJp: 'あたたかいお茶を ください。', exampleVi: 'Cho tôi xin một tách trà ấm.' },
    ],
  },

  // ================= LỚP 8 =================
  {
    id: 'g8_l1',
    grade: 8,
    lessonNumber: 1,
    title: 'Bài 1: Sở thích & Thời gian rảnh (しゅみ)',
    topic: 'Sở thích',
    words: [
      { id: 'g8_1_01', japanese: '趣味', hiragana: 'しゅみ', romaji: 'shumi', meaningVi: 'Sở thích', meaningEn: 'Hobby', exampleJp: '私の趣味は 読書です。', exampleVi: 'Sở thích của tôi là đọc sách.' },
      { id: 'g8_1_02', japanese: '音楽', hiragana: 'おんがく', romaji: 'ongaku', meaningVi: 'Âm nhạc', meaningEn: 'Music', exampleJp: '日本の音楽を よく聞きます。', exampleVi: 'Tôi thường nghe nhạc Nhật.' },
      { id: 'g8_1_03', japanese: '映画', hiragana: 'えいが', romaji: 'eiga', meaningVi: 'Phim điện ảnh', meaningEn: 'Movie', exampleJp: '週末に 映画を見に行きます。', exampleVi: 'Cuối tuần tôi đi xem phim.' },
      { id: 'g8_1_04', japanese: '写真', hiragana: 'しゃしん', romaji: 'shashin', meaningVi: 'Bức ảnh', meaningEn: 'Photograph', exampleJp: '桜の写真を とりました。', exampleVi: 'Tôi đã chụp ảnh hoa anh đào.' },
      { id: 'g8_1_05', japanese: '料理', hiragana: 'りょうり', romaji: 'ryouri', meaningVi: 'Nấu ăn / món ăn', meaningEn: 'Cooking / Dish', exampleJp: '休みの日に 料理を作ります。', exampleVi: 'Ngày nghỉ tôi tự nấu ăn.' },
      { id: 'g8_1_06', japanese: '運動', hiragana: 'うんどう', romaji: 'undou', meaningVi: 'Vận động / thể dục', meaningEn: 'Exercise', exampleJp: '毎日 運動しています。', exampleVi: 'Tôi tập thể dục mỗi ngày.' },
      { id: 'g8_1_07', japanese: '水泳', hiragana: 'すいえい', romaji: 'suiei', meaningVi: 'Bơi lội', meaningEn: 'Swimming', exampleJp: '夏に 水泳がしたいです。', exampleVi: 'Mùa hè tôi muốn đi bơi.' },
      { id: 'g8_1_08', japanese: '旅行', hiragana: 'りょこう', romaji: 'ryokou', meaningVi: 'Du lịch', meaningEn: 'Travel', exampleJp: 'いつか 日本へ旅行したいです。', exampleVi: 'Một ngày nào đó tôi muốn đi du lịch Nhật.' },
      { id: 'g8_1_09', japanese: '漫画', hiragana: 'まんが', romaji: 'manga', meaningVi: 'Truyện tranh Nhật', meaningEn: 'Manga / Comic', exampleJp: '放課後に 漫画を読みます。', exampleVi: 'Sau giờ học tôi đọc truyện tranh.' },
      { id: 'g8_1_10', japanese: '練習', hiragana: 'れんしゅう', romaji: 'renshuu', meaningVi: 'Luyện tập', meaningEn: 'Practice', exampleJp: '漢字を 書く練習をします。', exampleVi: 'Tôi luyện tập viết chữ Kanji.' },
    ],
  },
  {
    id: 'g8_l2',
    grade: 8,
    lessonNumber: 2,
    title: 'Bài 2: Thời tiết & Mùa trong năm (きせつ)',
    topic: 'Thiên nhiên',
    words: [
      { id: 'g8_2_01', japanese: '天気', hiragana: 'てんき', romaji: 'tenki', meaningVi: 'Thời tiết', meaningEn: 'Weather', exampleJp: '今日は いい天気ですね。', exampleVi: 'Hôm nay thời tiết đẹp quá nhỉ.' },
      { id: 'g8_2_02', japanese: '春', hiragana: 'はる', romaji: 'haru', meaningVi: 'Mùa xuân', meaningEn: 'Spring', exampleJp: '春に 桜がさきます。', exampleVi: 'Vào mùa xuân hoa anh đào nở.' },
      { id: 'g8_2_03', japanese: '夏', hiragana: 'なつ', romaji: 'natsu', meaningVi: 'Mùa hè', meaningEn: 'Summer', exampleJp: '日本の夏は 暑いです。', exampleVi: 'Mùa hè ở Nhật rất nóng.' },
      { id: 'g8_2_04', japanese: '秋', hiragana: 'あき', romaji: 'aki', meaningVi: 'Mùa thu', meaningEn: 'Autumn', exampleJp: '秋は 涼しくて過ごしやすいです。', exampleVi: 'Mùa thu mát mẻ và dễ chịu.' },
      { id: 'g8_2_05', japanese: '冬', hiragana: 'ふゆ', romaji: 'fuyu', meaningVi: 'Mùa đông', meaningEn: 'Winter', exampleJp: '冬に 雪がふります。', exampleVi: 'Vào mùa đông tuyết rơi.' },
      { id: 'g8_2_06', japanese: '雨', hiragana: 'あめ', romaji: 'ame', meaningVi: 'Cơn mưa', meaningEn: 'Rain', exampleJp: '雨が ふっています。', exampleVi: 'Trời đang đổ mưa.' },
      { id: 'g8_2_07', japanese: '雪', hiragana: 'ゆき', romaji: 'yuki', meaningVi: 'Tuyết', meaningEn: 'Snow', exampleJp: '白い雪が つもりました。', exampleVi: 'Tuyết trắng đã phủ dày.' },
      { id: 'g8_2_08', japanese: '風', hiragana: 'かぜ', romaji: 'kaze', meaningVi: 'Gió', meaningEn: 'Wind', exampleJp: '今日は 風が強いです。', exampleVi: 'Hôm nay gió thổi mạnh.' },
      { id: 'g8_2_09', japanese: '暑い', hiragana: 'あつい', romaji: 'atsui', meaningVi: 'Nóng (thời tiết)', meaningEn: 'Hot (weather)', exampleJp: '昨日は とても暑かったです。', exampleVi: 'Hôm qua trời rất nóng.' },
      { id: 'g8_2_10', japanese: '寒い', hiragana: 'さむい', romaji: 'samui', meaningVi: 'Lạnh (thời tiết)', meaningEn: 'Cold (weather)', exampleJp: '外は 寒いので気をつけて。', exampleVi: 'Bên ngoài lạnh nên cẩn thận nhé.' },
    ],
  },

  // ================= LỚP 9 =================
  {
    id: 'g9_l1',
    grade: 9,
    lessonNumber: 1,
    title: 'Bài 1: Mục tiêu & Tương lai (しょうらい)',
    topic: 'Định hướng',
    words: [
      { id: 'g9_1_01', japanese: '将来', hiragana: 'しょうらい', romaji: 'shourai', meaningVi: 'Tương lai', meaningEn: 'Future', exampleJp: '将来、通訳になりたいです。', exampleVi: 'Tương lai tôi muốn làm phiên dịch viên.' },
      { id: 'g9_1_02', japanese: '夢', hiragana: 'ゆめ', romaji: 'yume', meaningVi: 'Ước mơ / giấc mơ', meaningEn: 'Dream', exampleJp: '大きな夢を もっています。', exampleVi: 'Tôi có một ước mơ lớn.' },
      { id: 'g9_1_03', japanese: '経験', hiragana: 'けいけん', romaji: 'keiken', meaningVi: 'Kinh nghiệm', meaningEn: 'Experience', exampleJp: 'いい経験に なりました。', exampleVi: 'Đó đã trở thành một trải nghiệm quý báu.' },
      { id: 'g9_1_04', japanese: '努力', hiragana: 'どりょく', romaji: 'doryoku', meaningVi: 'Nỗ lực / cố gắng', meaningEn: 'Effort', exampleJp: '毎日 努力すれば必ずできます。', exampleVi: 'Nếu nỗ lực mỗi ngày chắc chắn sẽ làm được.' },
      { id: 'g9_1_05', japanese: '試験', hiragana: 'しけん', romaji: 'shiken', meaningVi: 'Kỳ thi', meaningEn: 'Exam', exampleJp: '来月 卒業試験があります。', exampleVi: 'Tháng sau có kỳ thi tốt nghiệp.' },
      { id: 'g9_1_06', japanese: '合格', hiragana: 'ごうかく', romaji: 'goukaku', meaningVi: 'Thi đỗ / trúng tuyển', meaningEn: 'Pass (an exam)', exampleJp: '希望の高校に 合格しました。', exampleVi: 'Tôi đã thi đỗ vào trường THPT mơ ước.' },
      { id: 'g9_1_07', japanese: '目標', hiragana: 'もくひょう', romaji: 'mokuhyou', meaningVi: 'Mục tiêu', meaningEn: 'Goal', exampleJp: '今年の目標は N5合格です。', exampleVi: 'Mục tiêu năm nay là đỗ N5.' },
      { id: 'g9_1_08', japanese: '習慣', hiragana: 'しゅうかん', romaji: 'shuukan', meaningVi: 'Thói quen', meaningEn: 'Habit', exampleJp: '早起きの習慣をつけました。', exampleVi: 'Tôi đã rèn thói quen dậy sớm.' },
      { id: 'g9_1_09', japanese: '準備', hiragana: 'じゅんび', romaji: 'junbi', meaningVi: 'Chuẩn bị', meaningEn: 'Preparation', exampleJp: '発表の準備が おわりました。', exampleVi: 'Tôi đã chuẩn bị xong bài thuyết trình.' },
      { id: 'g9_1_10', japanese: '成功', hiragana: 'せいこう', romaji: 'seikou', meaningVi: 'Thành công', meaningEn: 'Success', exampleJp: 'みんなで 協力して成功しました。', exampleVi: 'Mọi người cùng hợp sức nên đã thành công.' },
    ],
  },
  {
    id: 'g9_l2',
    grade: 9,
    lessonNumber: 2,
    title: 'Bài 2: Xã hội & Môi trường (かんきょう)',
    topic: 'Xã hội',
    words: [
      { id: 'g9_2_01', japanese: '環境', hiragana: 'かんきょう', romaji: 'kankyou', meaningVi: 'Môi trường', meaningEn: 'Environment', exampleJp: '地球の環境を 守りましょう。', exampleVi: 'Hãy cùng bảo vệ môi trường Trái Đất.' },
      { id: 'g9_2_02', japanese: '自然', hiragana: 'しぜん', romaji: 'shizen', meaningVi: 'Thiên nhiên', meaningEn: 'Nature', exampleJp: 'ここには 豊かな自然があります。', exampleVi: 'Nơi đây có thiên nhiên trù phú.' },
      { id: 'g9_2_03', japanese: '文化', hiragana: 'ぶんか', romaji: 'bunka', meaningVi: 'Văn hóa', meaningEn: 'Culture', exampleJp: '日本の伝統文化に興味があります。', exampleVi: 'Tôi hứng thú với văn hóa truyền thống Nhật.' },
      { id: 'g9_2_04', japanese: '交通', hiragana: 'こうつう', romaji: 'koutsuu', meaningVi: 'Giao thông', meaningEn: 'Traffic / Transport', exampleJp: '交通ルールを まもります。', exampleVi: 'Tôi tuân thủ luật lệ giao thông.' },
      { id: 'g9_2_05', japanese: '安全', hiragana: 'あんぜん', romaji: 'anzen', meaningVi: 'An toàn', meaningEn: 'Safety', exampleJp: '安全な通学路を選びます。', exampleVi: 'Tôi chọn tuyến đường đến trường an toàn.' },
      { id: 'g9_2_06', japanese: '大切', hiragana: 'たいせつ', romaji: 'taisetsu', meaningVi: 'Quan trọng / quý giá', meaningEn: 'Important / Precious', exampleJp: '健康は 一番大切です。', exampleVi: 'Sức khỏe là điều quan trọng nhất.' },
      { id: 'g9_2_07', japanese: '約束', hiragana: 'やくそく', romaji: 'yakusoku', meaningVi: 'Lời hứa / cuộc hẹn', meaningEn: 'Promise / Appointment', exampleJp: '約束の時間を まもります。', exampleVi: 'Tôi giữ đúng giờ hẹn.' },
      { id: 'g9_2_08', japanese: '意見', hiragana: 'いけん', romaji: 'iken', meaningVi: 'Ý kiến', meaningEn: 'Opinion', exampleJp: '自分の意見を はっきり言います。', exampleVi: 'Tôi trình bày rõ ý kiến của mình.' },
      { id: 'g9_2_09', japanese: '協力', hiragana: 'きょうりょく', romaji: 'kyouryoku', meaningVi: 'Hợp tác', meaningEn: 'Cooperation', exampleJp: 'クラスのみんなと 協力します。', exampleVi: 'Tôi hợp tác với tất cả các bạn trong lớp.' },
      { id: 'g9_2_10', japanese: '国際', hiragana: 'こくさい', romaji: 'kokusai', meaningVi: 'Quốc tế', meaningEn: 'International', exampleJp: '国際交流イベントに 参加します。', exampleVi: 'Tôi tham gia sự kiện giao lưu quốc tế.' },
    ],
  },
];

export function getReferenceLessonsByGrade(grade: ThcsGrade): GradeLesson[] {
  return GRADE_REFERENCE_LESSONS.filter((l) => l.grade === grade);
}
