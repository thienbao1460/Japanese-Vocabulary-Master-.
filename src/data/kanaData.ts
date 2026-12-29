export type KanaScript = 'hiragana' | 'katakana';
export type KanaGroup = 'basic' | 'dakuten' | 'yoon';

export interface KanaEntry {
  char: string;
  romaji: string;
  viGuide: string;
  strokes: number;
  strokeTip: string;
  exampleWord: string;
  exampleMeaning: string;
}

export const HIRAGANA_BASIC: KanaEntry[] = [
  { char: 'あ', romaji: 'a', viGuide: 'Đọc như "a" tiếng Việt, ngắn gọn', strokes: 3, strokeTip: 'Ngang → dọc cong → vòng tròn từ phải qua trái', exampleWord: 'あさ (asa)', exampleMeaning: 'Buổi sáng' },
  { char: 'い', romaji: 'i', viGuide: 'Đọc như "i" tiếng Việt', strokes: 2, strokeTip: 'Nét trái cong móc nhẹ → nét phải ngắn hơn', exampleWord: 'いぬ (inu)', exampleMeaning: 'Con chó' },
  { char: 'う', romaji: 'u', viGuide: 'Đọc giữa "ư" và "u", môi thả lỏng', strokes: 2, strokeTip: 'Nét ngắn trên đầu → nét cong xuống dưới', exampleWord: 'うみ (umi)', exampleMeaning: 'Biển' },
  { char: 'え', romaji: 'e', viGuide: 'Đọc như "ê" mở nhẹ', strokes: 2, strokeTip: 'Nét nghiêng trên → nét ngang ziczac cong', exampleWord: 'えき (eki)', exampleMeaning: 'Nhà ga' },
  { char: 'お', romaji: 'o', viGuide: 'Đọc như "ô" tròn môi nhẹ', strokes: 3, strokeTip: 'Ngang → dọc vòng phải → chấm nhỏ góc phải', exampleWord: 'おちゃ (ocha)', exampleMeaning: 'Trà xanh' },

  { char: 'か', romaji: 'ka', viGuide: 'Đọc như "ca"', strokes: 3, strokeTip: 'Ngang cong móc → xiên trái → nét ngắn phải', exampleWord: 'かさ (kasa)', exampleMeaning: 'Cái ô' },
  { char: 'き', romaji: 'ki', viGuide: 'Đọc như "ki"', strokes: 4, strokeTip: 'Hai nét ngang → nét xiên móc → đáy cong', exampleWord: 'きた (kita)', exampleMeaning: 'Hướng Bắc' },
  { char: 'く', romaji: 'ku', viGuide: 'Đọc như "cư/cu" nhẹ', strokes: 1, strokeTip: 'Một nét gập chữ V xoay trái', exampleWord: 'くつ (kutsu)', exampleMeaning: 'Giày' },
  { char: 'け', romaji: 'ke', viGuide: 'Đọc như "kê"', strokes: 3, strokeTip: 'Nét trái móc → ngang → dọc cong trái', exampleWord: 'けさ (kesa)', exampleMeaning: 'Sáng nay' },
  { char: 'こ', romaji: 'ko', viGuide: 'Đọc như "cô"', strokes: 2, strokeTip: 'Cong ngắn trên → cong móc dưới', exampleWord: 'ここ (koko)', exampleMeaning: 'Ở đây' },

  { char: 'さ', romaji: 'sa', viGuide: 'Đọc như "sa/xa"', strokes: 3, strokeTip: 'Ngang → xiên móc → đường cong phía dưới', exampleWord: 'さかな (sakana)', exampleMeaning: 'Con cá' },
  { char: 'し', romaji: 'shi', viGuide: 'Đọc như "si" hơi xì nhẹ', strokes: 1, strokeTip: 'Một nét móc câu cong từ trên xuống phải', exampleWord: 'しろ (shiro)', exampleMeaning: 'Màu trắng' },
  { char: 'す', romaji: 'su', viGuide: 'Đọc như "sư"', strokes: 2, strokeTip: 'Ngang → dọc tạo vòng nhỏ rồi vuốt xuống', exampleWord: 'すし (sushi)', exampleMeaning: 'Sushi' },
  { char: 'せ', romaji: 'se', viGuide: 'Đọc như "sê"', strokes: 3, strokeTip: 'Ngang dài → dọc móc phải → dọc cong trái', exampleWord: 'せかい (sekai)', exampleMeaning: 'Thế giới' },
  { char: 'そ', romaji: 'so', viGuide: 'Đọc như "sô"', strokes: 1, strokeTip: 'Viết liền một nét chữ Z nối vòng cong C', exampleWord: 'そら (sora)', exampleMeaning: 'Bầu trời' },

  { char: 'た', romaji: 'ta', viGuide: 'Đọc như "ta"', strokes: 4, strokeTip: 'Ngang → xiên trái → hai nét cong giống こ', exampleWord: 'たまご (tamago)', exampleMeaning: 'Trứng' },
  { char: 'ち', romaji: 'chi', viGuide: 'Đọc như "chi"', strokes: 2, strokeTip: 'Ngang → dọc cong tạo vòng sang phải', exampleWord: 'ちず (chizu)', exampleMeaning: 'Bản đồ' },
  { char: 'つ', romaji: 'tsu', viGuide: 'Đọc như "tsư" (đầu lưỡi chạm chân răng)', strokes: 1, strokeTip: 'Một nét cong tròn sang phải rồi uốn xuống', exampleWord: 'つき (tsuki)', exampleMeaning: 'Mặt trăng' },
  { char: 'て', romaji: 'te', viGuide: 'Đọc như "tê"', strokes: 1, strokeTip: 'Ngang ngắn rồi vòng cung sang trái xuống', exampleWord: 'てがみ (tegami)', exampleMeaning: 'Bức thư' },
  { char: 'と', romaji: 'to', viGuide: 'Đọc như "tô"', strokes: 2, strokeTip: 'Xiên ngắn xuống → vòng cong hình chữ C', exampleWord: 'とけい (tokei)', exampleMeaning: 'Đồng hồ' },

  { char: 'な', romaji: 'na', viGuide: 'Đọc như "na"', strokes: 4, strokeTip: 'Ngang → xiên → chấm phải → móc thắt nút', exampleWord: 'なつ (natsu)', exampleMeaning: 'Mùa hè' },
  { char: 'に', romaji: 'ni', viGuide: 'Đọc như "ni"', strokes: 3, strokeTip: 'Dọc trái móc → hai nét ngang cong giống こ', exampleWord: 'にほん (nihon)', exampleMeaning: 'Nhật Bản' },
  { char: 'ぬ', romaji: 'nu', viGuide: 'Đọc như "nư/nu"', strokes: 2, strokeTip: 'Xiên cong → vòng tròn xoắn đuôi nhỏ', exampleWord: 'ぬの (nuno)', exampleMeaning: 'Vải' },
  { char: 'ね', romaji: 'ne', viGuide: 'Đọc như "nê"', strokes: 2, strokeTip: 'Dọc thẳng → ziczac cong rồi thắt nút nhỏ', exampleWord: 'ねこ (neko)', exampleMeaning: 'Con mèo' },
  { char: 'の', romaji: 'no', viGuide: 'Đọc như "nô"', strokes: 1, strokeTip: 'Xiên xuống trái rồi vòng cung ôm sang phải', exampleWord: 'のり (nori)', exampleMeaning: 'Rong biển' },

  { char: 'は', romaji: 'ha', viGuide: 'Đọc như "ha"', strokes: 3, strokeTip: 'Dọc trái móc → ngang → dọc thắt nút nhỏ', exampleWord: 'はな (hana)', exampleMeaning: 'Bông hoa' },
  { char: 'ひ', romaji: 'hi', viGuide: 'Đọc như "hi"', strokes: 1, strokeTip: 'Một nét uốn chữ U lệch kéo xiên xuống phải', exampleWord: 'ひと (hito)', exampleMeaning: 'Con người' },
  { char: 'ふ', romaji: 'fu', viGuide: 'Thổi hơi nhẹ giữa "phư" và "hư"', strokes: 4, strokeTip: 'Chấm trên → móc giữa → chấm trái → chấm phải', exampleWord: 'ふゆ (fuyu)', exampleMeaning: 'Mùa đông' },
  { char: 'へ', romaji: 'he', viGuide: 'Đọc như "hê"', strokes: 1, strokeTip: 'Một nét núi nhọn nghiêng sang phải', exampleWord: 'へや (heya)', exampleMeaning: 'Căn phòng' },
  { char: 'ほ', romaji: 'ho', viGuide: 'Đọc như "hô"', strokes: 4, strokeTip: 'Giống は nhưng có hai nét ngang phía trên', exampleWord: 'ほし (hoshi)', exampleMeaning: 'Ngôi sao' },

  { char: 'ま', romaji: 'ma', viGuide: 'Đọc như "ma"', strokes: 3, strokeTip: 'Hai nét ngang → dọc thắt nút giống は', exampleWord: 'まち (machi)', exampleMeaning: 'Thị trấn' },
  { char: 'み', romaji: 'mi', viGuide: 'Đọc như "mi"', strokes: 2, strokeTip: 'Nét số 2 uốn nút → nét cắt chéo bên phải', exampleWord: 'みず (mizu)', exampleMeaning: 'Nước' },
  { char: 'む', romaji: 'mu', viGuide: 'Đọc như "mư/mu"', strokes: 3, strokeTip: 'Ngang → dọc vòng nút kéo móc → chấm phải', exampleWord: 'むら (mura)', exampleMeaning: 'Ngôi làng' },
  { char: 'め', romaji: 'me', viGuide: 'Đọc như "mê"', strokes: 2, strokeTip: 'Giống ぬ nhưng không có vòng xoắn đuôi', exampleWord: 'めがね (megane)', exampleMeaning: 'Mắt kính' },
  { char: 'も', romaji: 'mo', viGuide: 'Đọc như "mô"', strokes: 3, strokeTip: 'Nét móc giống し → hai nét ngang cắt qua', exampleWord: 'もり (mori)', exampleMeaning: 'Khu rừng' },

  { char: 'や', romaji: 'ya', viGuide: 'Đọc như "da/ya"', strokes: 3, strokeTip: 'Vòng cung móc → chấm giữa → nét chéo trái', exampleWord: 'やま (yama)', exampleMeaning: 'Ngọn núi' },
  { char: 'ゆ', romaji: 'yu', viGuide: 'Đọc như "diu/yu"', strokes: 2, strokeTip: 'Dọc cong vòng phải → nét cắt giữa cong trái', exampleWord: 'ゆき (yuki)', exampleMeaning: 'Tuyết' },
  { char: 'よ', romaji: 'yo', viGuide: 'Đọc như "dô/yo"', strokes: 2, strokeTip: 'Ngang ngắn phải → dọc thắt nút ở đáy', exampleWord: 'よる (yoru)', exampleMeaning: 'Ban đêm' },

  { char: 'ら', romaji: 'ra', viGuide: 'Đọc nhẹ giữa "ra" và "la"', strokes: 2, strokeTip: 'Nét xiên trên đầu → đường cong số 5', exampleWord: 'らいねん (rainen)', exampleMeaning: 'Năm sau' },
  { char: 'り', romaji: 'ri', viGuide: 'Đọc nhẹ giữa "ri" và "li"', strokes: 2, strokeTip: 'Dọc trái móc → dọc phải dài cong trái', exampleWord: 'りんご (ringo)', exampleMeaning: 'Quả táo' },
  { char: 'る', romaji: 'ru', viGuide: 'Đọc nhẹ giữa "rư" và "lư"', strokes: 1, strokeTip: 'Giống số 3 nhưng cuộn tròn nhỏ ở cuối', exampleWord: 'るす (rusu)', exampleMeaning: 'Vắng nhà' },
  { char: 'れ', romaji: 're', viGuide: 'Đọc nhẹ giữa "rê" và "lê"', strokes: 2, strokeTip: 'Dọc thẳng → ziczac cong mở sang phải', exampleWord: 'れきし (rekishi)', exampleMeaning: 'Lịch sử' },
  { char: 'ろ', romaji: 'ro', viGuide: 'Đọc nhẹ giữa "rô" và "lô"', strokes: 1, strokeTip: 'Giống số 3, kết thúc mở không cuộn tròn', exampleWord: 'ろく (roku)', exampleMeaning: 'Số 6' },

  { char: 'わ', romaji: 'wa', viGuide: 'Đọc như "oa/wa"', strokes: 2, strokeTip: 'Dọc thẳng → ziczac cong mở giống れ không móc', exampleWord: 'わたし (watashi)', exampleMeaning: 'Tôi' },
  { char: 'を', romaji: 'wo (o)', viGuide: 'Dùng làm trợ từ, đọc là "ô"', strokes: 3, strokeTip: 'Ngang → gập xuống giống ち → nét cong C', exampleWord: 'ほんを よむ', exampleMeaning: 'Đọc sách' },
  { char: 'ん', romaji: 'n', viGuide: 'Âm mũi "n/ng/m" tùy âm sau', strokes: 1, strokeTip: 'Một nét giống chữ h viết nghiêng mềm', exampleWord: 'ほん (hon)', exampleMeaning: 'Quyển sách' },
];

export const HIRAGANA_DAKUTEN: KanaEntry[] = [
  { char: 'が', romaji: 'ga', viGuide: 'Đọc như "ga"', strokes: 5, strokeTip: 'Viết か + hai dấu tenten (゛) góc trên phải', exampleWord: 'がっこう (gakkou)', exampleMeaning: 'Trường học' },
  { char: 'ぎ', romaji: 'gi', viGuide: 'Đọc như "ghi"', strokes: 6, strokeTip: 'Viết き + hai dấu tenten', exampleWord: 'ぎんこう (ginkou)', exampleMeaning: 'Ngân hàng' },
  { char: 'ぐ', romaji: 'gu', viGuide: 'Đọc như "gư/gu"', strokes: 3, strokeTip: 'Viết く + hai dấu tenten', exampleWord: 'ぐんて (gunte)', exampleMeaning: 'Găng tay vải' },
  { char: 'げ', romaji: 'ge', viGuide: 'Đọc như "ghê"', strokes: 5, strokeTip: 'Viết け + hai dấu tenten', exampleWord: 'げんき (genki)', exampleMeaning: 'Khỏe mạnh' },
  { char: 'ご', romaji: 'go', viGuide: 'Đọc như "gô"', strokes: 4, strokeTip: 'Viết こ + hai dấu tenten', exampleWord: 'ごはん (gohan)', exampleMeaning: 'Cơm' },

  { char: 'ざ', romaji: 'za', viGuide: 'Đọc như "da/za" rung nhẹ', strokes: 5, strokeTip: 'Viết さ + hai dấu tenten', exampleWord: 'ざっし (zasshi)', exampleMeaning: 'Tạp chí' },
  { char: 'じ', romaji: 'ji', viGuide: 'Đọc như "di/gi"', strokes: 3, strokeTip: 'Viết し + hai dấu tenten', exampleWord: 'じかん (jikan)', exampleMeaning: 'Thời gian' },
  { char: 'ず', romaji: 'zu', viGuide: 'Đọc như "dư/zu"', strokes: 4, strokeTip: 'Viết す + hai dấu tenten', exampleWord: 'ずぼん (zubon)', exampleMeaning: 'Quần dài' },
  { char: 'ぜ', romaji: 'ze', viGuide: 'Đọc như "dê/ze"', strokes: 5, strokeTip: 'Viết せ + hai dấu tenten', exampleWord: 'ぜんぶ (zenbu)', exampleMeaning: 'Tất cả' },
  { char: 'ぞ', romaji: 'zo', viGuide: 'Đọc như "dô/zo"', strokes: 3, strokeTip: 'Viết そ + hai dấu tenten', exampleWord: 'ぞう (zou)', exampleMeaning: 'Con voi' },

  { char: 'だ', romaji: 'da', viGuide: 'Đọc như "đa"', strokes: 6, strokeTip: 'Viết た + hai dấu tenten', exampleWord: 'だいがく (daigaku)', exampleMeaning: 'Đại học' },
  { char: 'ぢ', romaji: 'ji (di)', viGuide: 'Đọc giống じ (ji)', strokes: 4, strokeTip: 'Viết ち + hai dấu tenten', exampleWord: 'はなぢ (hanaji)', exampleMeaning: 'Chảy máu cam' },
  { char: 'づ', romaji: 'zu (du)', viGuide: 'Đọc giống ず (zu)', strokes: 3, strokeTip: 'Viết つ + hai dấu tenten', exampleWord: 'つづく (tsuzuku)', exampleMeaning: 'Tiếp tục' },
  { char: 'で', romaji: 'de', viGuide: 'Đọc như "đê"', strokes: 3, strokeTip: 'Viết て + hai dấu tenten', exampleWord: 'でんしゃ (densha)', exampleMeaning: 'Tàu điện' },
  { char: 'ど', romaji: 'do', viGuide: 'Đọc như "đô"', strokes: 4, strokeTip: 'Viết と + hai dấu tenten', exampleWord: 'ドア (doa)', exampleMeaning: 'Cánh cửa' },

  { char: 'ば', romaji: 'ba', viGuide: 'Đọc như "ba"', strokes: 5, strokeTip: 'Viết は + hai dấu tenten', exampleWord: 'ばしょ (basho)', exampleMeaning: 'Địa điểm' },
  { char: 'び', romaji: 'bi', viGuide: 'Đọc như "bi"', strokes: 3, strokeTip: 'Viết ひ + hai dấu tenten', exampleWord: 'びょういん (byouin)', exampleMeaning: 'Bệnh viện' },
  { char: 'ぶ', romaji: 'bu', viGuide: 'Đọc như "bư/bu"', strokes: 6, strokeTip: 'Viết ふ + hai dấu tenten', exampleWord: 'ぶたにく (butaniku)', exampleMeaning: 'Thịt heo' },
  { char: 'べ', romaji: 'be', viGuide: 'Đọc như "bê"', strokes: 3, strokeTip: 'Viết へ + hai dấu tenten', exampleWord: 'べんきょう (benkyou)', exampleMeaning: 'Học tập' },
  { char: 'ぼ', romaji: 'bo', viGuide: 'Đọc như "bô"', strokes: 6, strokeTip: 'Viết ほ + hai dấu tenten', exampleWord: 'ぼうし (boushi)', exampleMeaning: 'Cái mũ' },

  { char: 'ぱ', romaji: 'pa', viGuide: 'Đọc bật hơi "pa"', strokes: 4, strokeTip: 'Viết は + vòng tròn maru (゜) góc trên phải', exampleWord: 'ぱん (pan)', exampleMeaning: 'Bánh mì' },
  { char: 'ぴ', romaji: 'pi', viGuide: 'Đọc bật hơi "pi"', strokes: 2, strokeTip: 'Viết ひ + vòng tròn maru', exampleWord: 'ぴあの (piano)', exampleMeaning: 'Đàn piano' },
  { char: 'ぷ', romaji: 'pu', viGuide: 'Đọc bật hơi "pư/pu"', strokes: 5, strokeTip: 'Viết ふ + vòng tròn maru', exampleWord: 'てんぷら (tenpura)', exampleMeaning: 'Món tempura' },
  { char: 'ぺ', romaji: 'pe', viGuide: 'Đọc bật hơi "pê"', strokes: 2, strokeTip: 'Viết へ + vòng tròn maru', exampleWord: 'ぺん (pen)', exampleMeaning: 'Cây bút' },
  { char: 'ぽ', romaji: 'po', viGuide: 'Đọc bật hơi "pô"', strokes: 5, strokeTip: 'Viết ほ + vòng tròn maru', exampleWord: 'さんぽ (sanpo)', exampleMeaning: 'Đi dạo' },
];

export const HIRAGANA_YOON: KanaEntry[] = [
  { char: 'きゃ', romaji: 'kya', viGuide: 'Ghép nhanh "k + ya"', strokes: 7, strokeTip: 'き lớn + ゃ nhỏ thấp bên phải', exampleWord: 'きゃく (kyaku)', exampleMeaning: 'Khách' },
  { char: 'きゅ', romaji: 'kyu', viGuide: 'Ghép nhanh "k + yu"', strokes: 6, strokeTip: 'き lớn + ゅ nhỏ', exampleWord: 'きゅうり (kyuuri)', exampleMeaning: 'Dưa leo' },
  { char: 'きょ', romaji: 'kyo', viGuide: 'Ghép nhanh "k + yo"', strokes: 6, strokeTip: 'き lớn + ょ nhỏ', exampleWord: 'きょうしつ (kyoushitsu)', exampleMeaning: 'Phòng học' },

  { char: 'しゃ', romaji: 'sha', viGuide: 'Đọc như "sa/sha" nhanh', strokes: 4, strokeTip: 'し lớn + ゃ nhỏ', exampleWord: 'しゃしん (shashin)', exampleMeaning: 'Bức ảnh' },
  { char: 'しゅ', romaji: 'shu', viGuide: 'Đọc như "su/shu" nhanh', strokes: 3, strokeTip: 'し lớn + ゅ nhỏ', exampleWord: 'しゅくだい (shukudai)', exampleMeaning: 'Bài tập về nhà' },
  { char: 'しょ', romaji: 'sho', viGuide: 'Đọc như "sô/sho" nhanh', strokes: 3, strokeTip: 'し lớn + ょ nhỏ', exampleWord: 'しょくどう (shokudou)', exampleMeaning: 'Nhà ăn' },

  { char: 'ちゃ', romaji: 'cha', viGuide: 'Đọc như "cha"', strokes: 5, strokeTip: 'ち lớn + ゃ nhỏ', exampleWord: 'おちゃ (ocha)', exampleMeaning: 'Trà' },
  { char: 'ちゅ', romaji: 'chu', viGuide: 'Đọc như "chu/chiu"', strokes: 4, strokeTip: 'ち lớn + ゅ nhỏ', exampleWord: 'ちゅうがく (chuugaku)', exampleMeaning: 'THCS (cấp 2)' },
  { char: 'ちょ', romaji: 'cho', viGuide: 'Đọc như "chô"', strokes: 4, strokeTip: 'ち lớn + ょ nhỏ', exampleWord: 'ちょっと (chotto)', exampleMeaning: 'Một chút' },

  { char: 'にゃ', romaji: 'nya', viGuide: 'Đọc như "nha"', strokes: 6, strokeTip: 'に lớn + ゃ nhỏ', exampleWord: 'にゃん (nyan)', exampleMeaning: 'Tiếng mèo kêu' },
  { char: 'にゅ', romaji: 'nyu', viGuide: 'Đọc như "nhu/nhiu"', strokes: 5, strokeTip: 'に lớn + ゅ nhỏ', exampleWord: 'ぎゅうにゅう (gyuunyuu)', exampleMeaning: 'Sữa bò' },
  { char: 'にょ', romaji: 'nyo', viGuide: 'Đọc như "nhô"', strokes: 5, strokeTip: 'に lớn + ょ nhỏ', exampleWord: 'にょうぼう (nyoubou)', exampleMeaning: 'Vợ (khiêm nhường)' },

  { char: 'ひゃ', romaji: 'hya', viGuide: 'Ghép nhanh "h + ya"', strokes: 4, strokeTip: 'ひ lớn + ゃ nhỏ', exampleWord: 'ひゃく (hyaku)', exampleMeaning: 'Một trăm (100)' },
  { char: 'ひゅ', romaji: 'hyu', viGuide: 'Ghép nhanh "h + yu"', strokes: 3, strokeTip: 'ひ lớn + ゅ nhỏ', exampleWord: 'ひゅー', exampleMeaning: 'Tiếng gió vù' },
  { char: 'ひょ', romaji: 'hyo', viGuide: 'Ghép nhanh "h + yo"', strokes: 3, strokeTip: 'ひ lớn + ょ nhỏ', exampleWord: 'ひょう (hyou)', exampleMeaning: 'Bảng biểu / con báo' },

  { char: 'みゃ', romaji: 'mya', viGuide: 'Ghép nhanh "m + ya"', strokes: 5, strokeTip: 'み lớn + ゃ nhỏ', exampleWord: 'みゃく (myaku)', exampleMeaning: 'Mạch đập' },
  { char: 'みゅ', romaji: 'myu', viGuide: 'Ghép nhanh "m + yu"', strokes: 4, strokeTip: 'み lớn + ゅ nhỏ', exampleWord: 'みゅーじっく', exampleMeaning: 'Âm nhạc' },
  { char: 'みょ', romaji: 'myo', viGuide: 'Ghép nhanh "m + yo"', strokes: 4, strokeTip: 'み lớn + ょ nhỏ', exampleWord: 'みょうじ (myouji)', exampleMeaning: 'Họ (tên họ)' },

  { char: 'りゃ', romaji: 'rya', viGuide: 'Ghép nhanh "r + ya"', strokes: 5, strokeTip: 'り lớn + ゃ nhỏ', exampleWord: 'りゃくご (ryakugo)', exampleMeaning: 'Từ viết tắt' },
  { char: 'りゅ', romaji: 'ryu', viGuide: 'Ghép nhanh "r + yu"', strokes: 4, strokeTip: 'り lớn + ゅ nhỏ', exampleWord: 'りゅうがく (ryuugaku)', exampleMeaning: 'Du học' },
  { char: 'りょ', romaji: 'ryo', viGuide: 'Ghép nhanh "r + yo"', strokes: 4, strokeTip: 'り lớn + ょ nhỏ', exampleWord: 'りょこう (ryokou)', exampleMeaning: 'Du lịch' },

  { char: 'ぎゃ', romaji: 'gya', viGuide: 'Ghép nhanh "g + ya"', strokes: 9, strokeTip: 'ぎ lớn + ゃ nhỏ', exampleWord: 'ぎゃく (gyaku)', exampleMeaning: 'Ngược lại' },
  { char: 'ぎゅ', romaji: 'gyu', viGuide: 'Ghép nhanh "g + yu"', strokes: 8, strokeTip: 'ぎ lớn + ゅ nhỏ', exampleWord: 'ぎゅうにく (gyuuniku)', exampleMeaning: 'Thịt bò' },
  { char: 'ぎょ', romaji: 'gyo', viGuide: 'Ghép nhanh "g + yo"', strokes: 8, strokeTip: 'ぎ lớn + ょ nhỏ', exampleWord: 'ぎょうざ (gyouza)', exampleMeaning: 'Há cảo Nhật' },

  { char: 'じゃ', romaji: 'ja', viGuide: 'Đọc như "da/ja" nhẹ', strokes: 6, strokeTip: 'じ lớn + ゃ nhỏ', exampleWord: 'じゃあね (jaa ne)', exampleMeaning: 'Tạm biệt nhé' },
  { char: 'じゅ', romaji: 'ju', viGuide: 'Đọc như "du/ju" nhẹ', strokes: 5, strokeTip: 'じ lớn + ゅ nhỏ', exampleWord: 'じゅぎょう (jugyou)', exampleMeaning: 'Tiết học' },
  { char: 'じょ', romaji: 'jo', viGuide: 'Đọc như "dô/jo" nhẹ', strokes: 5, strokeTip: 'じ lớn + ょ nhỏ', exampleWord: 'じょうず (jouzu)', exampleMeaning: 'Giỏi, khéo' },

  { char: 'びゃ', romaji: 'bya', viGuide: 'Ghép nhanh "b + ya"', strokes: 6, strokeTip: 'び lớn + ゃ nhỏ', exampleWord: 'さんびゃく (sanbyaku)', exampleMeaning: 'Ba trăm (300)' },
  { char: 'びゅ', romaji: 'byu', viGuide: 'Ghép nhanh "b + yu"', strokes: 5, strokeTip: 'び lớn + ゅ nhỏ', exampleWord: 'びゅー', exampleMeaning: 'Tiếng vụt qua' },
  { char: 'びょ', romaji: 'byo', viGuide: 'Ghép nhanh "b + yo"', strokes: 5, strokeTip: 'び lớn + ょ nhỏ', exampleWord: 'びょういん (byouin)', exampleMeaning: 'Bệnh viện' },

  { char: 'ぴゃ', romaji: 'pya', viGuide: 'Ghép nhanh "p + ya"', strokes: 5, strokeTip: 'ぴ lớn + ゃ nhỏ', exampleWord: 'ろっぴゃく (roppyaku)', exampleMeaning: 'Sáu trăm (600)' },
  { char: 'ぴゅ', romaji: 'pyu', viGuide: 'Ghép nhanh "p + yu"', strokes: 4, strokeTip: 'ぴ lớn + ゅ nhỏ', exampleWord: 'こんぴゅーた', exampleMeaning: 'Máy tính' },
  { char: 'ぴょ', romaji: 'pyo', viGuide: 'Ghép nhanh "p + yo"', strokes: 4, strokeTip: 'ぴ lớn + ょ nhỏ', exampleWord: 'はっぴょう (happyou)', exampleMeaning: 'Thuyết trình' },
];

export const KATAKANA_BASIC: KanaEntry[] = [
  { char: 'ア', romaji: 'a', viGuide: 'Đọc như "a"', strokes: 2, strokeTip: 'Ngang gập xiên trái → nét cong xiên xuống', exampleWord: 'アイス (aisu)', exampleMeaning: 'Kem' },
  { char: 'イ', romaji: 'i', viGuide: 'Đọc như "i"', strokes: 2, strokeTip: 'Xiên cong trái → dọc thẳng giữa', exampleWord: 'インク (inku)', exampleMeaning: 'Mực' },
  { char: 'ウ', romaji: 'u', viGuide: 'Đọc giữa "ư" và "u"', strokes: 3, strokeTip: 'Dọc ngắn trên → dọc trái → ngang gập xuống', exampleWord: 'ウール (uuru)', exampleMeaning: 'Len' },
  { char: 'エ', romaji: 'e', viGuide: 'Đọc như "ê"', strokes: 3, strokeTip: 'Ngang trên → dọc giữa → ngang dưới dài hơn', exampleWord: 'エアコン (eakon)', exampleMeaning: 'Máy lạnh' },
  { char: 'オ', romaji: 'o', viGuide: 'Đọc như "ô"', strokes: 3, strokeTip: 'Ngang → dọc móc trái → nét xiên trái', exampleWord: 'オレンジ (orenji)', exampleMeaning: 'Quả cam' },

  { char: 'カ', romaji: 'ka', viGuide: 'Đọc như "ca"', strokes: 2, strokeTip: 'Ngang gập móc → xiên cong trái', exampleWord: 'カメラ (kamera)', exampleMeaning: 'Máy ảnh' },
  { char: 'キ', romaji: 'ki', viGuide: 'Đọc như "ki"', strokes: 3, strokeTip: 'Hai nét ngang xiên lên → nét chéo giữa', exampleWord: 'キー (kii)', exampleMeaning: 'Chìa khóa' },
  { char: 'ク', romaji: 'ku', viGuide: 'Đọc như "cư/cu"', strokes: 2, strokeTip: 'Xiên ngắn trái → ngang gập xiên dài', exampleWord: 'クラス (kurasu)', exampleMeaning: 'Lớp học' },
  { char: 'ケ', romaji: 'ke', viGuide: 'Đọc như "kê"', strokes: 3, strokeTip: 'Xiên trái → ngang → dọc cong trái', exampleWord: 'ケーキ (keeki)', exampleMeaning: 'Bánh kem' },
  { char: 'コ', romaji: 'ko', viGuide: 'Đọc như "cô"', strokes: 2, strokeTip: 'Ngang gập dọc → ngang đáy khép góc', exampleWord: 'コップ (koppu)', exampleMeaning: 'Cái cốc' },

  { char: 'サ', romaji: 'sa', viGuide: 'Đọc như "sa/xa"', strokes: 3, strokeTip: 'Ngang → dọc ngắn trái → dọc dài cong phải', exampleWord: 'サラダ (sarada)', exampleMeaning: 'Salad' },
  { char: 'シ', romaji: 'shi', viGuide: 'Đọc như "si"', strokes: 3, strokeTip: 'Hai gạch ngang ngắn xếp dọc → hất từ dưới lên', exampleWord: 'シャツ (shatsu)', exampleMeaning: 'Áo sơ mi' },
  { char: 'ス', romaji: 'su', viGuide: 'Đọc như "sư"', strokes: 2, strokeTip: 'Ngang gập xiên trái → nét ngắn xiên phải', exampleWord: 'スポーツ (supootsu)', exampleMeaning: 'Thể thao' },
  { char: 'セ', romaji: 'se', viGuide: 'Đọc như "sê"', strokes: 2, strokeTip: 'Ngang xiên gập móc → dọc cong sang phải', exampleWord: 'セーター (seetaa)', exampleMeaning: 'Áo len' },
  { char: 'ソ', romaji: 'so', viGuide: 'Đọc như "sô"', strokes: 2, strokeTip: 'Gạch chéo ngắn trái → nét vuốt từ trên xuống', exampleWord: 'ソファ (sofa)', exampleMeaning: 'Ghế sofa' },

  { char: 'タ', romaji: 'ta', viGuide: 'Đọc như "ta"', strokes: 3, strokeTip: 'Xiên trái → ngang gập xuống → chấm cắt giữa', exampleWord: 'タクシー (takushii)', exampleMeaning: 'Xe taxi' },
  { char: 'チ', romaji: 'chi', viGuide: 'Đọc như "chi"', strokes: 3, strokeTip: 'Xiên nhẹ trên → ngang → dọc cong trái', exampleWord: 'チーズ (chiizu)', exampleMeaning: 'Phô mai' },
  { char: 'ツ', romaji: 'tsu', viGuide: 'Đọc như "tsư"', strokes: 3, strokeTip: 'Hai gạch dọc ngắn xếp ngang → nét vuốt xuống', exampleWord: 'ツアー (tsuaa)', exampleMeaning: 'Chuyến du lịch' },
  { char: 'テ', romaji: 'te', viGuide: 'Đọc như "tê"', strokes: 3, strokeTip: 'Ngang ngắn → ngang dài → dọc cong trái', exampleWord: 'テスト (tesuto)', exampleMeaning: 'Bài kiểm tra' },
  { char: 'ト', romaji: 'to', viGuide: 'Đọc như "tô"', strokes: 2, strokeTip: 'Dọc thẳng → nét ngắn xiên xuống phải', exampleWord: 'トマト (tomato)', exampleMeaning: 'Cà chua' },

  { char: 'ナ', romaji: 'na', viGuide: 'Đọc như "na"', strokes: 2, strokeTip: 'Ngang → dọc cong sang trái', exampleWord: 'ナイフ (naifu)', exampleMeaning: 'Con dao' },
  { char: 'ニ', romaji: 'ni', viGuide: 'Đọc như "ni"', strokes: 2, strokeTip: 'Ngang ngắn trên → ngang dài dưới', exampleWord: 'ニュース (nyuusu)', exampleMeaning: 'Tin tức' },
  { char: 'ヌ', romaji: 'nu', viGuide: 'Đọc như "nư/nu"', strokes: 2, strokeTip: 'Ngang gập cong trái → nét xiên ngắn cắt qua', exampleWord: 'カヌー (kanuu)', exampleMeaning: 'Thuyền ca nô' },
  { char: 'ネ', romaji: 'ne', viGuide: 'Đọc như "nê"', strokes: 4, strokeTip: 'Chấm trên → ngang gập → dọc → xiên phải', exampleWord: 'ネクタイ (nekutai)', exampleMeaning: 'Cà vạt' },
  { char: 'ノ', romaji: 'no', viGuide: 'Đọc như "nô"', strokes: 1, strokeTip: 'Một nét xiên cong từ phải trên xuống trái dưới', exampleWord: 'ノート (nooto)', exampleMeaning: 'Vở ghi' },

  { char: 'ハ', romaji: 'ha', viGuide: 'Đọc như "ha"', strokes: 2, strokeTip: 'Xiên trái → xiên phải mở rộng', exampleWord: 'ハンバーガー', exampleMeaning: 'Bánh hamburger' },
  { char: 'ヒ', romaji: 'hi', viGuide: 'Đọc như "hi"', strokes: 2, strokeTip: 'Ngang xiên nhẹ → dọc cong sang phải', exampleWord: 'ヒーター (hiitaa)', exampleMeaning: 'Máy sưởi' },
  { char: 'フ', romaji: 'fu', viGuide: 'Thổi hơi nhẹ "phư/hư"', strokes: 1, strokeTip: 'Một nét ngang gập xiên cong xuống trái', exampleWord: 'フォーク (fooku)', exampleMeaning: 'Cái nĩa' },
  { char: 'ヘ', romaji: 'he', viGuide: 'Đọc như "hê"', strokes: 1, strokeTip: 'Giống へ nhưng góc nhọn rõ hơn', exampleWord: 'ヘルメット', exampleMeaning: 'Mũ bảo hiểm' },
  { char: 'ホ', romaji: 'ho', viGuide: 'Đọc như "hô"', strokes: 4, strokeTip: 'Ngang → dọc giữa móc → xiên trái → xiên phải', exampleWord: 'ホテル (hoteru)', exampleMeaning: 'Khách sạn' },

  { char: 'マ', romaji: 'ma', viGuide: 'Đọc như "ma"', strokes: 2, strokeTip: 'Ngang gập xiên trái → chấm ngắn phía dưới', exampleWord: 'マスク (masuku)', exampleMeaning: 'Khẩu trang' },
  { char: 'ミ', romaji: 'mi', viGuide: 'Đọc như "mi"', strokes: 3, strokeTip: 'Ba nét ngang xiên xuống phải xếp tầng', exampleWord: 'ミルク (miruku)', exampleMeaning: 'Sữa' },
  { char: 'ム', romaji: 'mu', viGuide: 'Đọc như "mư/mu"', strokes: 2, strokeTip: 'Nét gấp giống chữ V ngang → chấm phải', exampleWord: 'チーム (chiimu)', exampleMeaning: 'Đội nhóm' },
  { char: 'メ', romaji: 'me', viGuide: 'Đọc như "mê"', strokes: 2, strokeTip: 'Xiên dài trái → nét ngắn cắt chéo ở giữa', exampleWord: 'メモ (memo)', exampleMeaning: 'Ghi chú' },
  { char: 'モ', romaji: 'mo', viGuide: 'Đọc như "mô"', strokes: 3, strokeTip: 'Hai nét ngang → dọc gấp ngang đáy', exampleWord: 'モデル (moderu)', exampleMeaning: 'Mô hình / người mẫu' },

  { char: 'ヤ', romaji: 'ya', viGuide: 'Đọc như "da/ya"', strokes: 2, strokeTip: 'Ngang gập xiên → dọc xuyên qua', exampleWord: 'タイヤ (taiya)', exampleMeaning: 'Lốp xe' },
  { char: 'ユ', romaji: 'yu', viGuide: 'Đọc như "diu/yu"', strokes: 2, strokeTip: 'Ngang gập xuống → ngang đáy dài hơn', exampleWord: 'ユーモア (yuumoa)', exampleMeaning: 'Khiếu hài hước' },
  { char: 'ヨ', romaji: 'yo', viGuide: 'Đọc như "dô/yo"', strokes: 3, strokeTip: 'Ngang gập dọc → ngang giữa → ngang đáy', exampleWord: 'ヨガ (yoga)', exampleMeaning: 'Yoga' },

  { char: 'ラ', romaji: 'ra', viGuide: 'Đọc nhẹ giữa "ra" và "la"', strokes: 2, strokeTip: 'Ngang ngắn trên → ngang gập cong trái', exampleWord: 'ラジオ (rajio)', exampleMeaning: 'Đài radio' },
  { char: 'リ', romaji: 'ri', viGuide: 'Đọc nhẹ giữa "ri" và "li"', strokes: 2, strokeTip: 'Dọc ngắn trái → dọc dài cong trái', exampleWord: 'リボン (ribon)', exampleMeaning: 'Ruy băng' },
  { char: 'ル', romaji: 'ru', viGuide: 'Đọc nhẹ giữa "rư" và "lư"', strokes: 2, strokeTip: 'Xiên cong trái → dọc gập hất lên phải', exampleWord: 'ルール (ruuru)', exampleMeaning: 'Quy tắc' },
  { char: 'レ', romaji: 're', viGuide: 'Đọc nhẹ giữa "rê" và "lê"', strokes: 1, strokeTip: 'Một nét dọc thẳng gập hất dài lên phải', exampleWord: 'レモン (remon)', exampleMeaning: 'Quả chanh vàng' },
  { char: 'ロ', romaji: 'ro', viGuide: 'Đọc nhẹ giữa "rô" và "lô"', strokes: 3, strokeTip: 'Dọc trái → ngang gập dọc phải → ngang đáy', exampleWord: 'ロボット (robotto)', exampleMeaning: 'Người máy' },

  { char: 'ワ', romaji: 'wa', viGuide: 'Đọc như "oa/wa"', strokes: 2, strokeTip: 'Dọc ngắn trái → ngang gập cong trái', exampleWord: 'ワイン (wain)', exampleMeaning: 'Rượu vang' },
  { char: 'ヲ', romaji: 'wo (o)', viGuide: 'Ít dùng, đọc là "ô"', strokes: 3, strokeTip: 'Ngang trên → ngang giữa → xiên cong từ phải', exampleWord: 'ヲ (trợ từ)', exampleMeaning: 'Dạng Katakana của を' },
  { char: 'ン', romaji: 'n', viGuide: 'Âm mũi "n/ng/m"', strokes: 2, strokeTip: 'Gạch chéo ngắn trái → hất dài từ dưới lên', exampleWord: 'ペン (pen)', exampleMeaning: 'Cây bút' },
];

export const KATAKANA_DAKUTEN: KanaEntry[] = [
  { char: 'ガ', romaji: 'ga', viGuide: 'Đọc như "ga"', strokes: 4, strokeTip: 'カ + hai dấu tenten', exampleWord: 'ガス (gasu)', exampleMeaning: 'Khí gas' },
  { char: 'ギ', romaji: 'gi', viGuide: 'Đọc như "ghi"', strokes: 5, strokeTip: 'キ + hai dấu tenten', exampleWord: 'ギター (gitaa)', exampleMeaning: 'Đàn guitar' },
  { char: 'グ', romaji: 'gu', viGuide: 'Đọc như "gư/gu"', strokes: 4, strokeTip: 'ク + hai dấu tenten', exampleWord: 'グループ (guruupu)', exampleMeaning: 'Nhóm' },
  { char: 'ゲ', romaji: 'ge', viGuide: 'Đọc như "ghê"', strokes: 5, strokeTip: 'ケ + hai dấu tenten', exampleWord: 'ゲーム (geemu)', exampleMeaning: 'Trò chơi' },
  { char: 'ゴ', romaji: 'go', viGuide: 'Đọc như "gô"', strokes: 4, strokeTip: 'コ + hai dấu tenten', exampleWord: 'ゴルフ (gorufu)', exampleMeaning: 'Đánh golf' },

  { char: 'ザ', romaji: 'za', viGuide: 'Đọc như "da/za"', strokes: 5, strokeTip: 'サ + hai dấu tenten', exampleWord: 'ピザ (piza)', exampleMeaning: 'Bánh pizza' },
  { char: 'ジ', romaji: 'ji', viGuide: 'Đọc như "di/gi"', strokes: 5, strokeTip: 'シ + hai dấu tenten', exampleWord: 'ジュース (juusu)', exampleMeaning: 'Nước ép' },
  { char: 'ズ', romaji: 'zu', viGuide: 'Đọc như "dư/zu"', strokes: 4, strokeTip: 'ス + hai dấu tenten', exampleWord: 'チーズ (chiizu)', exampleMeaning: 'Phô mai' },
  { char: 'ゼ', romaji: 'ze', viGuide: 'Đọc như "dê/ze"', strokes: 4, strokeTip: 'セ + hai dấu tenten', exampleWord: 'ゼロ (zero)', exampleMeaning: 'Số không (0)' },
  { char: 'ゾ', romaji: 'zo', viGuide: 'Đọc như "dô/zo"', strokes: 4, strokeTip: 'ソ + hai dấu tenten', exampleWord: 'リゾート (rizooto)', exampleMeaning: 'Khu nghỉ dưỡng' },

  { char: 'ダ', romaji: 'da', viGuide: 'Đọc như "đa"', strokes: 5, strokeTip: 'タ + hai dấu tenten', exampleWord: 'ダンス (dansu)', exampleMeaning: 'Khiêu vũ' },
  { char: 'ヂ', romaji: 'ji (di)', viGuide: 'Đọc giống ジ', strokes: 5, strokeTip: 'チ + hai dấu tenten', exampleWord: 'ヂ', exampleMeaning: 'Ít dùng trong ngoại lai' },
  { char: 'ヅ', romaji: 'zu (du)', viGuide: 'Đọc giống ズ', strokes: 5, strokeTip: 'ツ + hai dấu tenten', exampleWord: 'ヅ', exampleMeaning: 'Ít dùng trong ngoại lai' },
  { char: 'デ', romaji: 'de', viGuide: 'Đọc như "đê"', strokes: 5, strokeTip: 'テ + hai dấu tenten', exampleWord: 'デザイン (dezain)', exampleMeaning: 'Thiết kế' },
  { char: 'ド', romaji: 'do', viGuide: 'Đọc như "đô"', strokes: 4, strokeTip: 'ト + hai dấu tenten', exampleWord: 'ドア (doa)', exampleMeaning: 'Cánh cửa' },

  { char: 'バ', romaji: 'ba', viGuide: 'Đọc như "ba"', strokes: 4, strokeTip: 'ハ + hai dấu tenten', exampleWord: 'バス (basu)', exampleMeaning: 'Xe buýt' },
  { char: 'ビ', romaji: 'bi', viGuide: 'Đọc như "bi"', strokes: 4, strokeTip: 'ヒ + hai dấu tenten', exampleWord: 'ビル (biru)', exampleMeaning: 'Tòa nhà cao tầng' },
  { char: 'ブ', romaji: 'bu', viGuide: 'Đọc như "bư/bu"', strokes: 3, strokeTip: 'フ + hai dấu tenten', exampleWord: 'ブログ (burogu)', exampleMeaning: 'Trang blog' },
  { char: 'ベ', romaji: 'be', viGuide: 'Đọc như "bê"', strokes: 3, strokeTip: 'ヘ + hai dấu tenten', exampleWord: 'ベッド (beddo)', exampleMeaning: 'Giường ngủ' },
  { char: 'ボ', romaji: 'bo', viGuide: 'Đọc như "bô"', strokes: 6, strokeTip: 'ホ + hai dấu tenten', exampleWord: 'ボール (booru)', exampleMeaning: 'Quả bóng' },

  { char: 'パ', romaji: 'pa', viGuide: 'Đọc bật hơi "pa"', strokes: 3, strokeTip: 'ハ + vòng tròn maru', exampleWord: 'パン (pan)', exampleMeaning: 'Bánh mì' },
  { char: 'ピ', romaji: 'pi', viGuide: 'Đọc bật hơi "pi"', strokes: 3, strokeTip: 'ヒ + vòng tròn maru', exampleWord: 'ピアノ (piano)', exampleMeaning: 'Đàn piano' },
  { char: 'プ', romaji: 'pu', viGuide: 'Đọc bật hơi "pư/pu"', strokes: 2, strokeTip: 'フ + vòng tròn maru', exampleWord: 'プール (puuru)', exampleMeaning: 'Hồ bơi' },
  { char: 'ペ', romaji: 'pe', viGuide: 'Đọc bật hơi "pê"', strokes: 2, strokeTip: 'ヘ + vòng tròn maru', exampleWord: 'ペット (petto)', exampleMeaning: 'Thú cưng' },
  { char: 'ポ', romaji: 'po', viGuide: 'Đọc bật hơi "pô"', strokes: 5, strokeTip: 'ホ + vòng tròn maru', exampleWord: 'ポスト (posuto)', exampleMeaning: 'Hòm thư' },
];

export const KATAKANA_YOON: KanaEntry[] = [
  { char: 'キャ', romaji: 'kya', viGuide: 'Ghép nhanh "k + ya"', strokes: 5, strokeTip: 'キ lớn + ャ nhỏ', exampleWord: 'キャンプ (kyanpu)', exampleMeaning: 'Cắm trại' },
  { char: 'キュ', romaji: 'kyu', viGuide: 'Ghép nhanh "k + yu"', strokes: 5, strokeTip: 'キ lớn + ュ nhỏ', exampleWord: 'バーベキュー', exampleMeaning: 'Tiệc nướng BBQ' },
  { char: 'キョ', romaji: 'kyo', viGuide: 'Ghép nhanh "k + yo"', strokes: 6, strokeTip: 'キ lớn + ョ nhỏ', exampleWord: 'キョウト', exampleMeaning: 'Kyoto' },

  { char: 'シャ', romaji: 'sha', viGuide: 'Đọc như "sha"', strokes: 5, strokeTip: 'シ lớn + ャ nhỏ', exampleWord: 'シャワー (shawaa)', exampleMeaning: 'Vòi sen' },
  { char: 'シュ', romaji: 'shu', viGuide: 'Đọc như "shu"', strokes: 5, strokeTip: 'シ lớn + ュ nhỏ', exampleWord: 'シュース', exampleMeaning: 'Giày thể thao' },
  { char: 'ショ', romaji: 'sho', viGuide: 'Đọc như "sho"', strokes: 6, strokeTip: 'シ lớn + ョ nhỏ', exampleWord: 'ショップ (shoppu)', exampleMeaning: 'Cửa hàng' },

  { char: 'チャ', romaji: 'cha', viGuide: 'Đọc như "cha"', strokes: 5, strokeTip: 'チ lớn + ャ nhỏ', exampleWord: 'チャンス (chansu)', exampleMeaning: 'Cơ hội' },
  { char: 'チュ', romaji: 'chu', viGuide: 'Đọc như "chu"', strokes: 5, strokeTip: 'チ lớn + ュ nhỏ', exampleWord: 'チューリップ', exampleMeaning: 'Hoa tulip' },
  { char: 'チョ', romaji: 'cho', viGuide: 'Đọc như "chô"', strokes: 6, strokeTip: 'チ lớn + ョ nhỏ', exampleWord: 'チョコ (choko)', exampleMeaning: 'Sô cô la' },

  { char: 'ニャ', romaji: 'nya', viGuide: 'Đọc như "nha"', strokes: 4, strokeTip: 'ニ lớn + ャ nhỏ', exampleWord: 'ニャー', exampleMeaning: 'Tiếng mèo' },
  { char: 'ニュ', romaji: 'nyu', viGuide: 'Đọc như "nhu"', strokes: 4, strokeTip: 'ニ lớn + ュ nhỏ', exampleWord: 'ニュース (nyuusu)', exampleMeaning: 'Tin tức' },
  { char: 'ニョ', romaji: 'nyo', viGuide: 'Đọc như "nhô"', strokes: 5, strokeTip: 'ニ lớn + ョ nhỏ', exampleWord: 'ニョッキ', exampleMeaning: 'Món gnocchi' },

  { char: 'ヒャ', romaji: 'hya', viGuide: 'Ghép nhanh "h + ya"', strokes: 4, strokeTip: 'ヒ lớn + ャ nhỏ', exampleWord: 'ヒャク', exampleMeaning: 'Trăm' },
  { char: 'ヒュ', romaji: 'hyu', viGuide: 'Ghép nhanh "h + yu"', strokes: 4, strokeTip: 'ヒ lớn + ュ nhỏ', exampleWord: 'ヒューマン', exampleMeaning: 'Con người' },
  { char: 'ヒョ', romaji: 'hyo', viGuide: 'Ghép nhanh "h + yo"', strokes: 5, strokeTip: 'ヒ lớn + ョ nhỏ', exampleWord: 'ヒョウ', exampleMeaning: 'Con báo' },

  { char: 'ミャ', romaji: 'mya', viGuide: 'Ghép nhanh "m + ya"', strokes: 5, strokeTip: 'ミ lớn + ャ nhỏ', exampleWord: 'ミャンマー', exampleMeaning: 'Myanmar' },
  { char: 'ミュ', romaji: 'myu', viGuide: 'Ghép nhanh "m + yu"', strokes: 5, strokeTip: 'ミ lớn + ュ nhỏ', exampleWord: 'ミュージカル', exampleMeaning: 'Nhạc kịch' },
  { char: 'ミョ', romaji: 'myo', viGuide: 'Ghép nhanh "m + yo"', strokes: 6, strokeTip: 'ミ lớn + ョ nhỏ', exampleWord: 'ミョー', exampleMeaning: 'Âm đặc biệt' },

  { char: 'リャ', romaji: 'rya', viGuide: 'Ghép nhanh "r + ya"', strokes: 4, strokeTip: 'リ lớn + ャ nhỏ', exampleWord: 'リャマ', exampleMeaning: 'Lạc đà llama' },
  { char: 'リュ', romaji: 'ryu', viGuide: 'Ghép nhanh "r + yu"', strokes: 4, strokeTip: 'リ lớn + ュ nhỏ', exampleWord: 'リュック (ryukku)', exampleMeaning: 'Ba lô' },
  { char: 'リョ', romaji: 'ryo', viGuide: 'Ghép nhanh "r + yo"', strokes: 5, strokeTip: 'リ lớn + ョ nhỏ', exampleWord: 'リョコウ', exampleMeaning: 'Du lịch' },

  { char: 'ギャ', romaji: 'gya', viGuide: 'Ghép nhanh "g + ya"', strokes: 7, strokeTip: 'ギ lớn + ャ nhỏ', exampleWord: 'ギャラリー', exampleMeaning: 'Phòng tranh' },
  { char: 'ギュ', romaji: 'gyu', viGuide: 'Ghép nhanh "g + yu"', strokes: 7, strokeTip: 'ギ lớn + ュ nhỏ', exampleWord: 'ギュッと', exampleMeaning: 'Ôm chặt' },
  { char: 'ギョ', romaji: 'gyo', viGuide: 'Ghép nhanh "g + yo"', strokes: 8, strokeTip: 'ギ lớn + ョ nhỏ', exampleWord: 'ギョーザ', exampleMeaning: 'Há cảo Nhật' },

  { char: 'ジャ', romaji: 'ja', viGuide: 'Đọc như "ja/da"', strokes: 7, strokeTip: 'ジ lớn + ャ nhỏ', exampleWord: 'ジャケット (jaketto)', exampleMeaning: 'Áo khoác' },
  { char: 'ジュ', romaji: 'ju', viGuide: 'Đọc như "ju/du"', strokes: 7, strokeTip: 'ジ lớn + ュ nhỏ', exampleWord: 'ジュース (juusu)', exampleMeaning: 'Nước trái cây' },
  { char: 'ジョ', romaji: 'jo', viGuide: 'Đọc như "jo/dô"', strokes: 8, strokeTip: 'ジ lớn + ョ nhỏ', exampleWord: 'ジョギング (jogingu)', exampleMeaning: 'Chạy bộ' },

  { char: 'ビャ', romaji: 'bya', viGuide: 'Ghép nhanh "b + ya"', strokes: 6, strokeTip: 'ビ lớn + ャ nhỏ', exampleWord: 'ビャク', exampleMeaning: 'Âm ghép biya' },
  { char: 'ビュ', romaji: 'byu', viGuide: 'Ghép nhanh "b + yu"', strokes: 6, strokeTip: 'ビ lớn + ュ nhỏ', exampleWord: 'ビュー (byuu)', exampleMeaning: 'Quang cảnh' },
  { char: 'ビョ', romaji: 'byo', viGuide: 'Ghép nhanh "b + yo"', strokes: 7, strokeTip: 'ビ lớn + ョ nhỏ', exampleWord: 'ビョウ', exampleMeaning: 'Âm ghép biyo' },

  { char: 'ピャ', romaji: 'pya', viGuide: 'Ghép nhanh "p + ya"', strokes: 5, strokeTip: 'ピ lớn + ャ nhỏ', exampleWord: 'ピャク', exampleMeaning: 'Âm ghép piya' },
  { char: 'ピュ', romaji: 'pyu', viGuide: 'Ghép nhanh "p + yu"', strokes: 5, strokeTip: 'ピ lớn + ュ nhỏ', exampleWord: 'コンピューター', exampleMeaning: 'Máy vi tính' },
  { char: 'ピョ', romaji: 'pyo', viGuide: 'Ghép nhanh "p + yo"', strokes: 6, strokeTip: 'ピ lớn + ョ nhỏ', exampleWord: 'ピョン', exampleMeaning: 'Tiếng nhảy tưng' },
];

export function getKanaList(script: KanaScript, group: KanaGroup): KanaEntry[] {
  if (script === 'hiragana') {
    if (group === 'basic') return HIRAGANA_BASIC;
    if (group === 'dakuten') return HIRAGANA_DAKUTEN;
    return HIRAGANA_YOON;
  }
  if (group === 'basic') return KATAKANA_BASIC;
  if (group === 'dakuten') return KATAKANA_DAKUTEN;
  return KATAKANA_YOON;
}
