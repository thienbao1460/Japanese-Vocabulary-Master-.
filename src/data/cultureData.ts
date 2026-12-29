import kyotoFestivalImg from '../assets/images/culture_kyoto_festival_1798548797752.jpg';
import matchaWagashiImg from '../assets/images/culture_matcha_wagashi_1798548797531.jpg';
import fujiSpringImg from '../assets/images/culture_fuji_spring_1798548798514.jpg';

export interface CultureTopic {
  id: string;
  category: string;
  title: string;
  jpTitle: string;
  image?: string;
  summary: string;
  fact: string;
  vocab: Array<{ word: string; reading: string; meaning: string }>;
}

export const CULTURE_TOPICS: CultureTopic[] = [
  {
    id: 'festivals',
    category: 'Lễ hội',
    title: 'Matsuri & Lễ hội đèn lồng Kyoto',
    jpTitle: '日本の祭り',
    image: kyotoFestivalImg,
    summary: 'Mỗi mùa ở Nhật đều gắn liền với những lễ hội truyền thống như Gion Matsuri, Tanabata hay Hanami ngắm hoa anh đào. Người dân mặc yukata dạo bước giữa phố đèn lồng rực rỡ.',
    fact: 'Gion Matsuri tại Kyoto có lịch sử hơn 1.100 năm và kéo dài suốt cả tháng 7.',
    vocab: [
      { word: '祭り', reading: 'まつり', meaning: 'Lễ hội' },
      { word: '提灯', reading: 'ちょうちん', meaning: 'Đèn lồng giấy' },
      { word: '浴衣', reading: 'ゆかた', meaning: 'Yukata mùa hè' },
      { word: '花火', reading: 'はなび', meaning: 'Pháo hoa' },
    ],
  },
  {
    id: 'food',
    category: 'Ẩm thực',
    title: 'Trà đạo & Bánh ngọt Wagashi',
    jpTitle: '抹茶と和菓子',
    image: matchaWagashiImg,
    summary: 'Ẩm thực Nhật tôn vinh tính mùa vụ (Shun). Vị đắng thanh của Matcha hòa quyện hoàn hảo cùng vị ngọt dịu và hình dáng tinh xảo của Wagashi theo từng tháng.',
    fact: 'Trước khi uống trà xanh đậm vị, người Nhật thường ăn hết miếng wagashi để cân bằng vị giác.',
    vocab: [
      { word: '抹茶', reading: 'まっちゃ', meaning: 'Trà xanh matcha' },
      { word: '和菓子', reading: 'わがし', meaning: 'Bánh ngọt truyền thống' },
      { word: '茶道', reading: 'さどう', meaning: 'Trà đạo' },
      { word: '季節感', reading: 'きせつかん', meaning: 'Cảm nhận bốn mùa' },
    ],
  },
  {
    id: 'landmarks',
    category: 'Địa điểm',
    title: 'Núi Phú Sĩ & Mùa hoa anh đào',
    jpTitle: '富士山と桜',
    image: fujiSpringImg,
    summary: 'Núi Phú Sĩ (3.776 m) là biểu tượng tinh thần và là Di sản Văn hóa Thế giới của Nhật Bản. Khoảnh khắc hoa anh đào bung nở soi bóng bên hồ Kawaguchiko thu hút du khách khắp thế giới.',
    fact: 'Mùa ngắm hoa anh đào (Hanami) ở mỗi vùng Nhật Bản thường chỉ rộ trong khoảng 1–2 tuần.',
    vocab: [
      { word: '富士山', reading: 'ふじさん', meaning: 'Núi Phú Sĩ' },
      { word: '桜', reading: 'さくら', meaning: 'Hoa anh đào' },
      { word: '花見', reading: 'はなみ', meaning: 'Ngắm hoa' },
      { word: '世界遺産', reading: 'せかいいさん', meaning: 'Di sản thế giới' },
    ],
  },
  {
    id: 'etiquette',
    category: 'Phép tắc',
    title: 'Văn hóa cúi chào Ojigi & Ứng xử',
    jpTitle: 'お辞儀とマナー',
    summary: 'Cúi chào đúng góc độ thể hiện sự tôn trọng: 15° chào hỏi nhẹ (Eshaku), 30° lịch sự thường ngày (Keirei), 45° cảm ơn sâu sắc hoặc xin lỗi (Saikeirei).',
    fact: 'Không bao giờ cắm thẳng đôi đũa vào bát cơm vì đó là nghi thức cúng người đã khuất.',
    vocab: [
      { word: 'お辞儀', reading: 'おじぎ', meaning: 'Cúi chào' },
      { word: '敬語', reading: 'けいご', meaning: 'Kính ngữ' },
      { word: '礼儀', reading: 'れいぎ', meaning: 'Lễ nghi' },
      { word: '感謝', reading: 'かんしゃ', meaning: 'Lòng biết ơn' },
    ],
  },
  {
    id: 'history',
    category: 'Lịch sử',
    title: 'Từ thời Edo đến Nhật Bản hiện đại',
    jpTitle: '江戸から現代へ',
    summary: 'Hơn 250 năm hòa bình thời Edo đã sản sinh ra tranh khắc gỗ Ukiyo-e, kịch Kabuki, thơ Haiku và nền giáo dục phổ cập rộng rãi — đặt nền móng cho sự phát triển thần kỳ thời Minh Trị.',
    fact: 'Edo chính là tên gọi cũ của thủ đô Tokyo ngày nay.',
    vocab: [
      { word: '歴史', reading: 'れきし', meaning: 'Lịch sử' },
      { word: '伝統', reading: 'でんとう', meaning: 'Truyền thống' },
      { word: '時代', reading: 'じだい', meaning: 'Thời đại' },
      { word: '浮世絵', reading: 'うきよえ', meaning: 'Tranh khắc gỗ Ukiyo-e' },
    ],
  },
  {
    id: 'school',
    category: 'Học đường',
    title: 'Đời sống trường học Nhật Bản',
    jpTitle: '学校生活',
    summary: 'Học sinh Nhật tự tay dọn dẹp lớp học sau giờ học (O-sōji), tham gia câu lạc bộ thể thao/văn hóa (Bukatsu) và cùng nhau chuẩn bị lễ hội trường (Bunkasai).',
    fact: 'Năm học mới tại Nhật Bản bắt đầu vào tháng 4 — đúng mùa hoa anh đào nở rộ.',
    vocab: [
      { word: '部活', reading: 'ぶかつ', meaning: 'Hoạt động câu lạc bộ' },
      { word: '文化祭', reading: 'ぶんかさい', meaning: 'Lễ hội văn hóa trường' },
      { word: '掃除', reading: 'そうじ', meaning: 'Dọn vệ sinh' },
      { word: '入学式', reading: 'にゅうがくしき', meaning: 'Lễ khai giảng/nhập học' },
    ],
  },
  {
    id: 'daily',
    category: 'Thường nhật',
    title: 'Cửa hàng tiện lợi & Văn hóa tàu điện',
    jpTitle: '日常生活',
    summary: 'Hệ thống tàu điện đúng giờ đến từng phút và các cửa hàng Konbini mở cửa 24/7 là nét đặc trưng quen thuộc của nhịp sống đô thị Nhật Bản.',
    fact: 'Khi đi thang cuốn, ở Tokyo người ta thường đứng bên trái, còn ở Osaka lại đứng bên phải.',
    vocab: [
      { word: '電車', reading: 'でんしゃ', meaning: 'Tàu điện' },
      { word: '時間厳守', reading: 'じかんげんしゅ', meaning: 'Đúng giờ tuyệt đối' },
      { word: '整理整頓', reading: 'せいりせいとん', meaning: 'Gọn gàng ngăn nắp' },
      { word: '自動販売機', reading: 'じどうはんばいき', meaning: 'Máy bán hàng tự động' },
    ],
  },
  {
    id: 'facts',
    category: 'Sự thật thú vị',
    title: 'Tinh thần Mottainai & Omotenashi',
    jpTitle: 'もったいない・おもてなし',
    summary: '“Mottainai” nhắc nhở trân trọng đồ vật và tránh lãng phí; “Omotenashi” là nghệ thuật tiếp đón chu đáo xuất phát từ tấm lòng không đòi hỏi đền đáp.',
    fact: 'Nhật Bản có hơn 6.800 hòn đảo lớn nhỏ trải dài theo hình vòng cung ở Thái Bình Dương.',
    vocab: [
      { word: 'もったいない', reading: 'もったいない', meaning: 'Lãng phí quá!' },
      { word: 'おもてなし', reading: 'おもてなし', meaning: 'Lòng hiếu khách' },
      { word: '改善', reading: 'かいぜん', meaning: 'Cải tiến liên tục (Kaizen)' },
      { word: '木漏れ日', reading: 'こもれび', meaning: 'Ánh nắng xuyên qua tán lá' },
    ],
  },
];
