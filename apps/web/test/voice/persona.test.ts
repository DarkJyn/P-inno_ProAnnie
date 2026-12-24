// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ANNIE_SYSTEM_INSTRUCTION as P } from "@/voice/persona";

describe("persona: quy tắc an toàn cho trẻ (#19)", () => {
  it("chống đổi vai / jailbreak", () => {
    expect(P).toContain("giả vờ là");
    expect(P).toContain("quên luật");
  });
  it("không hỏi thông tin cá nhân (tên trường, địa chỉ, số điện thoại)", () => {
    expect(P).toMatch(/tên trường/);
    expect(P).toMatch(/địa chỉ/);
    expect(P).toMatch(/số điện thoại/);
  });
  it("không khuyến khích giữ bí mật với bố mẹ", () => {
    expect(P).toMatch(/giữ bí mật với bố mẹ/);
  });
  it("bé bị đau/sợ/bị xâm hại/tự hại → bảo người lớn tin cậy, không hỏi dồn, không gọi show_visual", () => {
    const sec = P.slice(P.indexOf("# Khi bé bị đau"));
    expect(sec).toMatch(/làm đau bản thân/);
    expect(sec).toMatch(/người lớn mà bé tin tưởng/);
    expect(sec).toMatch(/Không hỏi dồn/);
    expect(sec).toMatch(/KHÔNG gọi show_visual/);
  });
});

describe("persona: câu đố chạm vào vật trong hình", () => {
  it("với hiện tượng tự nhiên, đáp án là tên một vật bé nhìn thấy trong hình", () => {
    const sec = P.slice(P.indexOf("# Hình minh hoạ"));
    expect(sec).toMatch(/chạm vào vật đó/);
    for (const name of ["Mặt Trời", "đám mây", "hơi nước", "cầu vồng", "Mặt Trăng", "Trái Đất", "rễ cây"]) expect(sec).toContain(name);
  });
});

describe("persona: dữ liệu cho hình trên bàn", () => {
  it("nhắc điền things, quiz.choices và nhóm của sorting", () => {
    expect(P).toMatch(/things/);
    expect(P).toMatch(/quiz\.choices/);
    expect(P).toContain('"groups"');
  });
});
