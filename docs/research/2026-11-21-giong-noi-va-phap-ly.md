# Nghiên cứu giọng nói (STT / TTS / speech-to-speech) & pháp lý dữ liệu trẻ em

> Tổng hợp ngày 2026-11-21. Nhiều giá lấy từ nguồn bên thứ ba — **kiểm tra lại trang giá chính thức trước khi chốt.** [V] = đã xác nhận nguồn chính thức, [3P] = bên thứ ba/marketing, [U] = chưa xác minh.

## 1. Speech-to-text tiếng Việt có streaming
| Nhà cung cấp | Giá | Ghi chú |
|---|---|---|
| Soniox STT | ~$0.12–0.18/giờ [3P] | Rẻ nhất; tự công bố WER VI 1.25% |
| OpenAI gpt-realtime-whisper | ~$0.017/phút [3P] | Tiếng Việt chưa được liệt kê chính thức [U] |
| ElevenLabs Scribe v2 Realtime | ~$0.39/giờ [3P] | ~150 ms; Scribe v1 WER 3.5% FLEURS-vi |
| Deepgram Nova-3 (vi) | ~$0.006–0.009/phút [3P] | Có VI từ 11/2025 |
| Google Chirp 3, Azure vi-VN | ~$0.016/phút (Google) [3P] | |
| FPT.AI / Viettel / Zalo | liên hệ [U] | VLSP T1 WER: Viettel 14.5, Google 19.5, FPT 28.8 |

**Giọng trẻ em:** chưa có benchmark/corpus tiếng Việt công khai. Nghiên cứu tiếng Anh: WER trẻ em cao hơn người lớn 1.5–3 lần; fine-tune Whisper giảm 13.9% → 9.1%; wav2vec2 fine-tune tốt hơn Whisper fine-tune trên giọng trẻ. → Cần tự thu bộ đánh giá (có đồng ý của phụ huynh) và thiết kế chịu lỗi: câu trả lời ngắn, cho chọn bằng chạm, hỏi lại khi không chắc.

## 2. ASR tự host
| Mô hình | WER VI (CMV/VIVOS/VLSP-T1) | License |
|---|---|---|
| ChunkFormer-Large-Vie (110M) | tốt nhất, TB 8.31 | **CC BY-NC (phi thương mại)** |
| PhoWhisper-large / medium (VinAI) | 8.14/4.67/13.75 · 8.27/4.97/14.12 | BSD-3 [U] |
| Whisper large-v3 / turbo | ~10.7% FLEURS-vi | MIT |
| wav2vec2-vi-vlsp2020 | –/8.61/15.18 | ứng viên fine-tune giọng trẻ |

## 3. Speech-to-speech realtime
| API | Tiếng Việt | Function call | Giá ước tính |
|---|---|---|---|
| **Gemini Live** | **vi-VN liệt kê chính thức** [V] | Có [V] | ~$0.005/phút vào, ~$0.018/phút ra [3P] |
| OpenAI Realtime (gpt-realtime-2) | đa ngôn ngữ, chưa liệt kê VI [U] | Có | ~$0.02/phút vào, ~$0.08/phút ra [3P] |

Cả hai gọi được function song song với audio → đủ để phát luồng hình minh họa.

## 4. TTS tiếng Việt
- ElevenLabs (v3/Flash): biểu cảm nhất, thiết kế giọng trẻ trung được.
- Azure vi-VN HoaiMy [V]: SSML chỉnh cao độ/tốc độ, 0.5M ký tự miễn phí/tháng.
- Google Chirp 3 HD / Gemini TTS [U]; FPT.AI / Viettel / Zalo: giọng vùng miền tốt [U].
- Tự host: **VieNeu-TTS 0.5B (Apache-2.0)**, **zalopay/vietnamese-tts F5 (CC-BY-4.0)**.
- Không nên clone giọng trẻ thật (vấn đề đồng ý); dùng giọng người trẻ vui vẻ.

## 5. Pháp lý
- **Việt Nam:** Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 hiệu lực 01/01/2026 + **Nghị định 356/2025 (thay NĐ 13/2023)**. Dữ liệu trẻ em do người đại diện thực hiện quyền; công khai/tiết lộ dữ liệu trẻ từ 7 tuổi cần đồng ý của cả trẻ và người đại diện. Giọng nói có thể là dữ liệu sinh trắc (nhạy cảm). Lưu trữ trong nước giảm nghĩa vụ chuyển dữ liệu ra nước ngoài. **Cần luật sư rà soát.**
- **COPPA (Mỹ, nếu ra quốc tế):** bắt buộc tuân thủ từ 22/04/2026; ghi âm giọng trẻ là thông tin cá nhân; ngoại lệ chỉ khi dùng để trả lời rồi **xoá ngay**.
- Nguyên tắc: không lưu audio, chọn nhà cung cấp zero-data-retention / có DPA, luồng xin đồng ý phụ huynh.

## Stack gợi ý
- **MVP nhanh:** Gemini Live (giọng ↔ giọng + function call sinh hình); phương án B: Soniox STT → LLM có tool call → ElevenLabs Flash / Azure HoaiMy.
- **Tối ưu chi phí / tự host:** VAD + PhoWhisper-medium hoặc Whisper-turbo (fine-tune giọng trẻ) → LLM → VieNeu-TTS 0.5B.

## Nguồn chính
- https://firebase.google.com/docs/ai-logic/live-api/limits-and-specs
- https://developers.openai.com/api/docs/guides/realtime-costs
- https://soniox.com/speech-to-text/use-cases/voice-agents/vietnamese
- https://deepgram.com/blog/deepgram-expands-nova-3-with-11-new-languages-across-europe-and-asia
- https://arxiv.org/pdf/2406.02555 (PhoWhisper) · https://huggingface.co/khanhld/chunkformer-large-vie
- https://arxiv.org/pdf/2406.10507 · https://arxiv.org/pdf/2309.07927 · https://arxiv.org/pdf/2307.13008 (ASR giọng trẻ em)
- https://pypi.org/project/vieneu/ · https://huggingface.co/zalopay/vietnamese-tts
- https://lsvn.vn/cong-bo-du-lieu-ca-nhan-cua-tre-tu-07-tuoi-phai-duoc-nguoi-dai-dien-dong-y-a167752.html
- https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule
