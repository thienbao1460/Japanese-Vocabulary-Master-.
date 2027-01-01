# Hướng dẫn cấu hình Supabase cho THCS Bình Thắng

Tài liệu này hướng dẫn từng bước chuyển đổi đầy đủ từ Firebase sang Supabase (giữ nguyên dữ liệu Firebase cũ cho đến khi bạn xác minh xong).

## 1. Tạo hoặc mở dự án Supabase
1. Truy cập [https://supabase.com/dashboard](https://supabase.com/dashboard) và đăng nhập.
2. Mở dự án Supabase hiện có của bạn (hoặc tạo dự án mới miễn phí, chọn region gần Việt Nam như `ap-southeast-1` Singapore).

## 2. Chạy SQL tạo toàn bộ bảng, RLS, Trigger, Storage & Realtime
1. Trong Supabase Dashboard → **SQL Editor** → **New Query**.
2. Sao chép toàn bộ nội dung file `supabase/migrations/001_initial_schema.sql`.
3. Bấm **Run**.
4. Các bảng được tạo tự động:
   - `profiles` (họ tên, username duy nhất, lớp, XP, cấp độ, chuỗi, vai trò — **không lưu mật khẩu**)
   - `user_settings` (giao diện, ngôn ngữ, `platform_state` đồng bộ đa thiết bị)
   - `learning_progress`, `vocabulary_progress`, `quiz_history`, `kanji_progress`, `grammar_progress`, `achievements`, `activity_events`
   - `public_decks`, `public_vocab`, `public_grammar` (chỉ Admin mới được ghi)
   - `leaderboard` (chỉ chủ sở hữu sửa chỉ số học tập; Admin chỉ ẩn/hiện/ghi chú)
   - `auth_rate_limits` (chỉ Edge Function dùng để chống brute-force)
   - Bucket Storage `avatars` (tối đa 2MB, chỉ ảnh)

## 3. Deploy 2 Edge Functions (đăng nhập bằng Username & kiểm tra Username)
Cài Supabase CLI (nếu chưa có) rồi chạy:

```bash
supabase login
supabase link --project-ref <YOUR_PROJECT_REF>
supabase functions deploy username-login --no-verify-jwt
supabase functions deploy check-username --no-verify-jwt
```

Supabase tự động cung cấp `SUPABASE_URL`, `SUPABASE_ANON_KEY`, và `SUPABASE_SERVICE_ROLE_KEY` bên trong Edge Functions — bạn **không bao giờ** đưa `SUPABASE_SERVICE_ROLE_KEY` vào frontend.

## 4. Cấu hình Google OAuth & Redirect URLs (hỗ trợ GitHub Pages)
1. **Authentication → URL Configuration**:
   - **Site URL**: `https://thienbao1460.github.io/Japanese-Vocabulary-Master-./` *(bắt buộc sửa khỏi `http://localhost:3000` mặc định, nếu không link đặt lại mật khẩu trong Gmail sẽ trả về `localhost:3000`)*
   - **Redirect URLs** (thêm từng dòng):
     - `https://thienbao1460.github.io/**`
     - `https://thienbao1460.github.io/Japanese-Vocabulary-Master-./`
     - `https://thienbao1460.github.io/Japanese-Vocabulary-Master-./**`
     - `http://localhost:3000/**`
     - (và URL preview AI Studio nếu bạn test trên preview)
2. **Authentication → Emails → Templates → Reset Password** *(khuyến nghị để bấm link trên điện thoại/máy khác không lỗi)*:
   - Đổi link trong nút đặt lại mật khẩu thành:
     `{{ .SiteURL }}?token_hash={{ .TokenHash }}&type=recovery`
   - Bấm **Save**.
3. **Authentication → Providers → Google**:
   - Bật **Enable Sign in with Google**.
   - Nhập **Client ID** và **Client Secret** từ Google Cloud Console.
   - Trong Google Cloud Console → OAuth 2.0 Client → **Authorized redirect URIs**, thêm đúng callback URL Supabase hiển thị (`https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`).
4. **Authentication → Providers → Email**:
   - Bật **Enable Email provider** và chọn yêu cầu xác nhận email (hoặc tắt tạm nếu bạn muốn học sinh đăng ký xong đăng nhập ngay không cần mở email — tuy nhiên khuyến nghị bật xác nhận email khi dùng thật).

## 5. Khai báo biến môi trường Frontend (`.env` / GitHub Actions)
Trong GitHub Repository → **Settings → Secrets and variables → Actions**, tạo hai giá trị sau (có thể đặt ở **Variables** hoặc **Secrets**):

- `VITE_SUPABASE_URL`: URL dự án, dạng `https://<YOUR_PROJECT_REF>.supabase.co`.
- `VITE_SUPABASE_ANON_KEY`: public anon/publishable key lấy trong Supabase Dashboard → **Project Settings → API Keys**.

Sau khi lưu cấu hình, mở tab **Actions** → **Deploy to GitHub Pages** → **Run workflow** để build và deploy lại (hoặc đẩy một commit mới). Nếu thiếu một trong hai giá trị, bước build sẽ báo lỗi thay vì deploy một trang không kết nối được.

Ở máy local, tạo file `.env` từ `.env.example` và điền cùng hai giá trị đó. Không commit file `.env`.

Chỉ dùng **Anon/Publishable Key** ở frontend. Tuyệt đối **không** gắn `SERVICE_ROLE_KEY` vào bất kỳ biến `VITE_*` nào.

## 6. Di chuyển dữ liệu Firebase cũ (an toàn, không xóa dữ liệu cũ)
- **Bộ bài học Excel công khai**: Sau khi đăng nhập Admin trên bản Supabase, bấm nút **"Chuyển dữ liệu Excel từ Firebase cũ"** trong mục Hồ sơ (Profile) để sao chép toàn bộ `publicDecks`, `publicVocab`, `publicGrammar` sang Supabase.
- **Tài khoản & mật khẩu cũ**: Mật khẩu cũ của Firebase Auth không thể sao chép thẳng sang Supabase Auth. Học sinh từng dùng Google chỉ cần bấm **Đăng nhập bằng Google** (cùng email) hoặc đăng ký mới / dùng **Quên mật khẩu** để đặt mật khẩu trên Supabase.
- **Bản sao lưu học tập cá nhân**: Học sinh có thể dùng nút **Xuất JSON** trước khi chuyển và **Nhập JSON** trong mục Sổ tay (Notebook) — hệ thống sẽ tự động đồng bộ toàn bộ lên Supabase.
