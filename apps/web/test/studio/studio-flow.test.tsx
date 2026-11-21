// @vitest-environment jsdom
import "../app/dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { POST } from "../../app/api/studio/route";
import { StudioScreen } from "../../app/studio/StudioScreen";

beforeEach(() => {
  delete process.env.GEMINI_API_KEY;
  // fetch → route thật (kịch bản mẫu, không mạng).
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => POST(new Request(new URL(url, "http://localhost"), init)));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("/studio — một lượt chữ đầy đủ", () => {
  it("hỏi → lời Annie + hình OpenUI hiện → 6 phép kiểm chứng → bấm đáp án thì app nhận sự kiện", async () => {
    const { container } = render(<StudioScreen />);
    const input = screen.getByLabelText("Câu hỏi của bé");
    const send = screen.getByRole("button", { name: /Hỏi Annie/ }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);

    fireEvent.change(input, { target: { value: "3 cộng 4 bằng mấy?" } });
    fireEvent.click(screen.getByRole("button", { name: /Hỏi Annie/ }));

    // Lời Annie xuất hiện, các bước đánh số là nút bấm được.
    await waitFor(() => expect(screen.getByRole("button", { name: /Đây là 3 quả táo/ })).toBeDefined(), { timeout: 5000 });
    // Hình dựng bằng EduKit từ mã OpenUI Lang vừa stream.
    await waitFor(() => expect(container.querySelector('[data-ek="scene"]')).not.toBeNull(), { timeout: 5000 });

    // Xong hẳn: nút "Chạy từng bước" xuất hiện, Quiz bấm được.
    await screen.findByRole("button", { name: /Chạy từng bước/ }, { timeout: 8000 });
    const inspector = screen.getByRole("complementary", { name: "Inspector OpenUI" });
    const proof = within(inspector).getByRole("region", { name: "Kiểm chứng khả thi" });
    await waitFor(() => expect(within(proof).getByText("5/6")).toBeDefined(), { timeout: 5000 });
    expect(proof.querySelectorAll('li[data-status="pass"]')).toHaveLength(5);

    // Mã hiển thị đúng dữ liệu của câu hỏi.
    expect(inspector.textContent).toContain("CountingObjects");

    const choice = (await screen.findByRole("button", { name: /^7/ })) as HTMLButtonElement;
    await waitFor(() => expect(choice.disabled).toBe(false));
    fireEvent.click(choice);
    await waitFor(() => expect(within(proof).getByText("6/6")).toBeDefined());
    expect(screen.getByText(/Đúng rồi! Bé chọn 7/)).toBeDefined();

    // Bấm bước 2 trong lời giải → focus_step trên hình.
    const step = screen.getByRole("button", { name: /Annie thêm 4 quả nữa/ });
    fireEvent.click(step);
    expect(step.getAttribute("aria-pressed")).toBe("true");
  }, 20_000);

  it("câu hỏi ngoài kịch bản → chỉ có lời Annie, không có khung hình", async () => {
    const { container } = render(<StudioScreen />);
    fireEvent.change(screen.getByLabelText("Câu hỏi của bé"), { target: { value: "Hôm nay ăn gì?" } });
    fireEvent.click(screen.getByRole("button", { name: /Hỏi Annie/ }));
    await waitFor(() => expect(screen.getByText(/Annie chưa biết vẽ/)).toBeDefined(), { timeout: 5000 });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Dừng" })).toBeNull(), { timeout: 5000 });
    expect(container.querySelector(".st-visual")).toBeNull();
  });

  it("Dừng giữa chừng: giữ phần đã có, báo đã dừng, hỏi lại được", async () => {
    render(<StudioScreen />);
    fireEvent.change(screen.getByLabelText("Câu hỏi của bé"), { target: { value: "Vì sao trời mưa?" } });
    fireEvent.click(screen.getByRole("button", { name: /Hỏi Annie/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Dừng" }));
    await screen.findByText(/Đã dừng/);
    expect(screen.getByRole("button", { name: /Hỏi Annie/ })).toBeDefined();
  });
});
