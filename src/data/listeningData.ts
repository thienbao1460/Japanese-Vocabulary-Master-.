export interface ListeningDrill {
  id: string;
  level: 'N5' | 'N4' | 'N3' | 'N2';
  topic: string;
  jp: string;
  hiragana: string;
  romaji: string;
  vi: string;
  en: string;
  pitchPattern: string;
  tip: string;
}

export const LISTENING_DRILLS: ListeningDrill[] = [
  {
    id: 'ld_1', level: 'N5', topic: 'Chào hỏi',
    jp: 'おはようございます。今日もよろしくお願いします。',
    hiragana: 'おはようございます。きょうも よろしく おねがいします。',
    romaji: 'Ohayō gozaimasu. Kyō mo yoroshiku onegaishimasu.',
    vi: 'Chào buổi sáng. Hôm nay cũng mong được giúp đỡ ạ.',
    en: 'Good morning. Thank you for your support today as well.',
    pitchPattern: 'お[はようご]ざいます (Heiban–Nakadaka)',
    tip: 'Ngắt nhịp nhẹ sau ございます trước khi nối sang 今日も.',
  },
  {
    id: 'ld_2', level: 'N5', topic: 'Mua sắm',
    jp: 'これはいくらですか。カードで払えますか。',
    hiragana: 'これは いくらですか。かーどで はらえますか。',
    romaji: 'Kore wa ikura desu ka. Kādo de haraemasu ka.',
    vi: 'Cái này bao nhiêu tiền ạ? Tôi thanh toán bằng thẻ được không?',
    en: 'How much is this? Can I pay by card?',
    pitchPattern: 'い[く]ら (Atamadaka) · はら[え]ます (Nakadaka)',
    tip: 'Lên giọng tự nhiên ở cuối chữ か để tạo ngữ điệu câu hỏi.',
  },
  {
    id: 'ld_3', level: 'N4', topic: 'Hẹn gặp',
    jp: 'もし時間があれば、週末に一緒にカフェへ行きませんか。',
    hiragana: 'もし じかんが あれば、しゅうまつに いっしょに かふぇへ いきませんか。',
    romaji: 'Moshi jikan ga areba, shūmatsu ni issho ni kafe e ikimasen ka.',
    vi: 'Nếu có thời gian, cuối tuần bạn đi cà phê cùng tôi nhé?',
    en: 'If you have time, would you like to go to a café together this weekend?',
    pitchPattern: 'じ[かん] (Odaka) · しゅう[まつ] (Heiban)',
    tip: 'Giọng điệu lời mời ませんか nên nhẹ nhàng, thân thiện.',
  },
  {
    id: 'ld_4', level: 'N4', topic: 'Giao thông',
    jp: '電車が遅れているため、少し到着が遅くなります。',
    hiragana: 'でんしゃが おくれているため、すこし とうちゃくが おそくなります。',
    romaji: 'Densha ga okurete iru tame, sukoshi tōchaku ga osoku narimasu.',
    vi: 'Vì tàu điện bị trễ nên tôi sẽ đến muộn một chút.',
    en: 'Because the train is delayed, my arrival will be slightly late.',
    pitchPattern: 'で[んしゃ] (Heiban) · お[そく] (Odaka)',
    tip: 'Chú ý trường âm とう (tō) trong とうちゃく.',
  },
  {
    id: 'ld_5', level: 'N3', topic: 'Công việc',
    jp: 'ご確認のほど、よろしくお願いいたします。',
    hiragana: 'ごかくにんの ほど、よろしく おねがいいたします。',
    romaji: 'Gokakunin no hodo, yoroshiku onegai itashimasu.',
    vi: 'Rất mong nhận được sự kiểm tra/xác nhận từ anh chị.',
    en: 'Thank you in advance for your review.',
    pitchPattern: 'かく[にん] (Heiban)',
    tip: 'Mẫu câu trang trọng dùng rất phổ biến trong email và trao đổi công sở Nhật.',
  },
  {
    id: 'ld_6', level: 'N2', topic: 'Thảo luận',
    jp: 'コストの観点からは、現行案を見直す必要があると思います。',
    hiragana: 'こすとの かんてんからは、げんこうあんを みなおす ひつようが あると おもいます。',
    romaji: 'Kosuto no kanten kara wa, genkōan o minaosu hitsuyō ga aru to omoimasu.',
    vi: 'Xét từ góc độ chi phí, tôi nghĩ cần xem xét lại phương án hiện hành.',
    en: 'From a cost perspective, I think we need to reconsider the current proposal.',
    pitchPattern: 'か[ん]てん (Atamadaka) · み[なお]す (Heiban)',
    tip: 'Nghỉ ngắn sau cụm chủ đề からは để người nghe dễ nắm trọng tâm.',
  },
];
