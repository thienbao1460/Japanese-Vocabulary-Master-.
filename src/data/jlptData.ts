import { JlptQuestion } from '../types';

/**
 * Unofficial JLPT-style practice question bank (N5–N1).
 * Clearly labeled as unofficial practice material in the UI.
 */
export const JLPT_QUESTION_BANK: JlptQuestion[] = [
  // N5
  {
    id: 'jlpt_n5_v1', level: 'N5', section: 'vocab', difficulty: 'basic',
    question: '「学校」の読み方はどれですか。',
    options: ['がくせい', 'がっこう', 'ぎんこう', 'こうこう'],
    correctIndex: 1,
    explanation: '「学校」đọc là がっこう (trường học). がくせい là 学生 (học sinh), ぎんこう là 銀行 (ngân hàng).',
  },
  {
    id: 'jlpt_n5_g1', level: 'N5', section: 'grammar', difficulty: 'basic',
    question: '毎日バス（　　）会社へ行きます。',
    options: ['を', 'に', 'で', 'が'],
    correctIndex: 2,
    explanation: 'Trợ từ で chỉ phương tiện di chuyển: バスで行きます (đi bằng xe buýt).',
  },
  {
    id: 'jlpt_n5_r1', level: 'N5', section: 'reading', difficulty: 'basic',
    passage: 'わたしは 毎朝 七時に おきます。朝ご飯を 食べてから、八時に 家を 出ます。',
    question: 'この人は 毎朝 何時に 家を 出ますか。',
    options: ['六時', '七時', '八時', '九時'],
    correctIndex: 2,
    explanation: 'Trong đoạn văn ghi rõ「八時に 家を 出ます」(ra khỏi nhà lúc 8 giờ).',
  },
  {
    id: 'jlpt_n5_l1', level: 'N5', section: 'listening', difficulty: 'basic',
    audioText: 'すみません、えきはどこですか。まっすぐいって、みぎにまがってください。',
    question: 'Nghe hướng dẫn chỉ đường: Để đến nhà ga thì cần làm gì?',
    options: ['Đi thẳng rồi rẽ phải', 'Đi thẳng rồi rẽ trái', 'Quay lại phía sau', 'Đi qua cầu'],
    correctIndex: 0,
    explanation: '「まっすぐいって、みぎにまがってください」nghĩa là đi thẳng rồi rẽ phải.',
  },

  // N4
  {
    id: 'jlpt_n4_v1', level: 'N4', section: 'vocab', difficulty: 'intermediate',
    question: 'あした テストが あるので、今夜（　　）します。',
    options: ['ふくしゅう', 'あんない', 'しょうかい', 'けいけん'],
    correctIndex: 0,
    explanation: '「復習 (ふくしゅう)」là ôn tập bài cũ. Hợp nghĩa với việc mai có bài kiểm tra.',
  },
  {
    id: 'jlpt_n4_g1', level: 'N4', section: 'grammar', difficulty: 'intermediate',
    question: '日本語が 話せる（　　）、毎日 練習しています。',
    options: ['ように', 'ために', 'そうに', 'までに'],
    correctIndex: 0,
    explanation: 'Động từ khả năng「話せる」đi với「ように」để diễn tả mục tiêu trạng thái (để có thể nói được).',
  },
  {
    id: 'jlpt_n4_r1', level: 'N4', section: 'reading', difficulty: 'intermediate',
    passage: '来週の日曜日に 友達と 桜を 見に 公園へ 行く よていです。雨が 降ったら、映画を 見に 行きます。',
    question: '雨が 降った場合、何を しますか。',
    options: ['公園へ 行きます', '家に います', '映画を 見ます', '買い物を します'],
    correctIndex: 2,
    explanation: 'Câu cuối nêu rõ:「雨が 降ったら、映画を 見に 行きます」(Nếu trời mưa thì sẽ đi xem phim).',
  },
  {
    id: 'jlpt_n4_l1', level: 'N4', section: 'listening', difficulty: 'intermediate',
    audioText: '会議は三時からの予定でしたが、三時半に変更になりました。',
    question: 'Nghe thông báo: Cuộc họp sẽ bắt đầu lúc mấy giờ?',
    options: ['2:30', '3:00', '3:30', '4:00'],
    correctIndex: 2,
    explanation: '「三時半に変更になりました」nghĩa là đã đổi sang 3 giờ rưỡi.',
  },

  // N3
  {
    id: 'jlpt_n3_v1', level: 'N3', section: 'vocab', difficulty: 'intermediate',
    question: '長い間 努力した（　　）、ついに 目標を 達成した。',
    options: ['おかげで', 'せいで', 'ついでに', 'かわりに'],
    correctIndex: 0,
    explanation: '「おかげで」dùng cho kết quả tích cực (nhờ vào sự nỗ lực). 「せいで」dùng cho kết quả xấu.',
  },
  {
    id: 'jlpt_n3_g1', level: 'N3', section: 'grammar', difficulty: 'intermediate',
    question: '忙し（　　）、睡眠時間は 確保したい。',
    options: ['ながら', 'つつも', 'くても', 'どころか'],
    correctIndex: 2,
    explanation: '「忙しくても」(cho dù bận rộn) biểu thị điều kiện nhượng bộ tự nhiên với tính từ い.',
  },
  {
    id: 'jlpt_n3_r1', level: 'N3', section: 'reading', difficulty: 'intermediate',
    passage: '新しい習慣を身につけるには、最初から無理をするより、毎日五分でもいいから続けることが大切だと言われる。',
    question: '筆者が 最も 伝えたいことは 何ですか。',
    options: ['初日から長時間勉強すべきだ', '少しずつでも継続することが大切だ', '五分では全く効果がない', '習慣は変えられない'],
    correctIndex: 1,
    explanation: 'Tác giả nhấn mạnh「毎日五分でもいいから続けることが大切だ」(mỗi ngày 5 phút cũng được, quan trọng là kiên trì).',
  },
  {
    id: 'jlpt_n3_l1', level: 'N3', section: 'listening', difficulty: 'intermediate',
    audioText: '資料の締め切りは今週の金曜日ですが、できれば木曜日までに出していただけますか。',
    question: 'Người nói mong muốn nhận tài liệu muộn nhất khi nào?',
    options: ['Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Hai tuần sau'],
    correctIndex: 1,
    explanation: 'Hạn chính thức là thứ Sáu nhưng người nói đề nghị「できれば木曜日までに」(nếu được thì trước thứ Năm).',
  },

  // N2
  {
    id: 'jlpt_n2_v1', level: 'N2', section: 'vocab', difficulty: 'advanced',
    question: '両国の関係を（　　）するための会議が開かれた。',
    options: ['改善', '後悔', '解散', '混乱'],
    correctIndex: 0,
    explanation: '「改善 (かいぜん)」nghĩa là cải thiện, nâng cao chất lượng mối quan hệ.',
  },
  {
    id: 'jlpt_n2_g1', level: 'N2', section: 'grammar', difficulty: 'advanced',
    question: 'この計画は、予算が足りない（　　）、中止せざるを得ない。',
    options: ['以上は', 'わりに', 'ほどに', 'つつ'],
    correctIndex: 0,
    explanation: '「〜以上は」diễn tả "một khi đã..." dẫn đến kết luận tất yếu phía sau.',
  },
  {
    id: 'jlpt_n2_r1', level: 'N2', section: 'reading', difficulty: 'advanced',
    passage: 'デジタル化が進む現代においても、対面での対話から生まれる信頼関係の価値は決して失われていない。',
    question: '筆者の考えに合うものはどれか。',
    options: ['対面対話は完全に不要になった', '対面対話の信頼価値は今も残っている', 'デジタル化を停止すべきだ', '信頼関係はネットだけで十分だ'],
    correctIndex: 1,
    explanation: '「決して失われていない」khẳng định giá trị tin cậy từ giao tiếp trực tiếp vẫn luôn còn đó.',
  },

  // N1
  {
    id: 'jlpt_n1_v1', level: 'N1', section: 'vocab', difficulty: 'advanced',
    question: 'この建築には、細部に至るまで職人の（　　）な技術が息づいている。',
    options: ['緻密', '怠慢', '稚拙', '杜撰'],
    correctIndex: 0,
    explanation: '「緻密 (ちみつ)」là tỉ mỉ, tinh xảo. Các từ còn lại đều mang nghĩa tiêu cực (lười biếng, vụng về, cẩu thả).',
  },
  {
    id: 'jlpt_n1_g1', level: 'N1', section: 'grammar', difficulty: 'advanced',
    question: 'いかに困難であろう（　　）、我々は前進をやめてはならない。',
    options: ['とも', 'がてら', 'そばから', 'べく'],
    correctIndex: 0,
    explanation: '「いかに〜とも」là cấu trúc văn viết N1 mang nghĩa "cho dù có khó khăn đến đâu đi nữa".',
  },
];
