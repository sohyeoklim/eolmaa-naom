package kr.jeongchongmu.auth.service;

import kr.jeongchongmu.auth.dto.AuthMail;
import org.springframework.web.util.HtmlUtils;

/** Image-free, inline-styled email with a plain-text alternative. */
final class AuthEmailTemplate {
    private AuthEmailTemplate() {}

    record Content(String subject, String text, String html) {}

    static Content render(AuthMail mail) {
        boolean reset = "reset".equals(mail.purpose());
        String purpose = reset ? "비밀번호 재설정" : "이메일 인증";
        String title = reset ? "비밀번호를 다시 설정할까요?" : "이메일을 인증해 주세요";
        String description = reset
            ? "안전한 비밀번호 변경을 위해<br>정총무 화면에 아래 인증번호를 입력해 주세요."
            : "내 계정을 안전하게 사용할 수 있도록<br>정총무 화면에 아래 인증번호를 입력해 주세요.";
        String text = "정총무 " + purpose + " 인증번호는 " + mail.code() + " 입니다.\n\n"
            + "발급 후 10분 안에 정총무 화면에 입력해 주세요.\n"
            + "인증번호를 다른 사람에게 알려주지 마세요.\n"
            + "요청하지 않았다면 이 메일을 무시해 주세요.\n\n"
            + "놀 땐 놀고, 정산은 정총무에게!";
        String html = """
            <!doctype html>
            <html lang="ko">
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <title>정총무 · {{purpose}}</title>
            </head>
            <body style="margin:0;padding:0;background-color:#F7F8F7;color:#1F2421;font-family:'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif;word-break:keep-all;overflow-wrap:break-word;-webkit-text-size-adjust:100%;">
              <div style="display:none;font-size:1px;color:#F7F8F7;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">정총무 {{purpose}} 안내입니다. 정총무 화면에 인증번호를 입력해 주세요.</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7F8F7;">
                <tr><td align="center" style="padding:32px 16px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
                    <tr><td style="padding:0 8px 20px;font-size:24px;font-weight:800;letter-spacing:-1px;color:#1F2421;">정총무<span style="color:#FF652F;">.</span></td></tr>
                    <tr><td style="background-color:#FFFFFF;border:1px solid #E8EAE8;border-top:4px solid #3DBE9B;border-radius:16px;padding:32px 24px;">
                      <p style="margin:0 0 16px;font-size:13px;font-weight:700;line-height:20px;color:#287A60;">{{purpose}}</p>
                      <h1 style="margin:0 0 16px;font-size:26px;line-height:38px;letter-spacing:-1px;font-weight:700;color:#1F2421;">{{title}}</h1>
                      <p style="margin:0 0 28px;font-size:15px;line-height:26px;color:#6B726D;">{{description}}</p>
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                        <tr><td align="center" style="background-color:#EDF9F5;border:1px solid #D2EEE3;border-radius:12px;padding:22px 8px;">
                          <p style="margin:0 0 10px;font-size:12px;line-height:18px;color:#287A60;">인증번호</p>
                          <p dir="ltr" style="margin:0;font-family:Consolas,'Courier New',monospace;font-size:36px;font-weight:700;letter-spacing:6px;line-height:48px;color:#173F32;white-space:nowrap;">{{code}}</p>
                        </td></tr>
                      </table>
                      <p style="margin:14px 0 28px;text-align:center;font-size:13px;line-height:22px;color:#6B726D;">발급 후 <strong style="color:#B8451D;">10분</strong> 동안 사용할 수 있어요.</p>
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                        <tr><td style="border-top:1px solid #E8EAE8;padding-top:22px;">
                          <p style="margin:0 0 6px;font-size:13px;font-weight:700;line-height:22px;color:#1F2421;">인증번호는 나만 확인해 주세요</p>
                          <p style="margin:0;font-size:13px;line-height:23px;color:#6B726D;">다른 사람에게 인증번호를 알려주지 마세요.<br>요청하지 않은 메일이라면 무시하셔도 됩니다.</p>
                        </td></tr>
                      </table>
                    </td></tr>
                    <tr><td align="center" style="padding:24px 8px 8px;font-size:12px;line-height:22px;color:#6B726D;">놀 땐 놀고, 정산은 정총무에게!<br>이 메일은 정총무의 본인 확인 요청으로 발송되었습니다.</td></tr>
                  </table>
                </td></tr>
              </table>
            </body>
            </html>
            """;
        html = html.replace("{{purpose}}", purpose).replace("{{title}}", title)
            .replace("{{description}}", description).replace("{{code}}", HtmlUtils.htmlEscape(mail.code()));
        return new Content("[정총무] " + purpose + " 인증번호", text, html);
    }
}
