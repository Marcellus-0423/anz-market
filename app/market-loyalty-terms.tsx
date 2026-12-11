"use client";

import { useState } from "react";
import { cardPortal, DEMO_POINTS, formatMoney, formatNumber, pointRewards, POINTS_SPEND, REFERRAL_POINTS } from "../lib/market";

type Language = "vi" | "hu";
type TermsLink = { href: string; label: string };
type TermsSection = { heading: string; paragraphs: string[]; links?: TermsLink[] };

const operator = {
  name: "KÉK ANZ MARKET Korlátolt Felelősségű Társaság",
  address: "1085 Budapest, József körút 69., földszint 1. ajtó",
  taxNumber: "26346656-2-42",
};

const consumerRights = "https://njt.jog.gov.hu/jogszabaly/1997-155-00-00";
const conciliation = "https://nkfh.gov.hu/bekelteto-testuletek";
const dataRights = "https://www.naih.hu/erintetti-jogok";
const forintsInHungarian = new Intl.NumberFormat("hu-HU");
const exampleAmount = 2590;
const examplePoints = Math.floor(exampleAmount / POINTS_SPEND);

const terms: Record<Language, {
  title: string;
  back: string;
  updated: string;
  redemptionTitle: string;
  redemptionIntro: string;
  redemptionLine: (points: number, percent: number) => string;
  trial: string;
  operator: string;
  address: string;
  taxNumber: string;
  sections: TermsSection[];
}> = {
  vi: {
    title: "Thể lệ chương trình tích điểm",
    back: "Về trang Tích điểm",
    updated: "Cập nhật ngày 11/12/2026",
    redemptionTitle: "Đổi điểm để được giảm giá",
    redemptionIntro: "Bạn có thể dùng điểm đã tích để giảm trực tiếp trên tiền hàng.",
    redemptionLine: (points, percent) => `${formatNumber(points)} điểm = giảm ${percent}% tiền hàng`,
    trial: `Website đang ở chế độ trải nghiệm. Khi đăng nhập, tài khoản có ${DEMO_POINTS} điểm mẫu ban đầu. Đơn thử, điểm mẫu và ưu đãi thử chỉ dùng trong bản trải nghiệm. Khi website chuyển sang bán thật, số dư được tính riêng từ đơn hàng và lượt giới thiệu đủ điều kiện trong chương trình chính thức.`,
    operator: "Đơn vị vận hành",
    address: "Trụ sở tại Hungary",
    taxNumber: "Mã số thuế",
    sections: [
      {
        heading: "Phạm vi và cách tham gia",
        paragraphs: [
          "Chương trình áp dụng cho các đơn hàng và lượt giới thiệu thành viên trên website ANZ MARKET bằng tài khoản đã đăng nhập qua ChatGPT. ANZ MARKET miễn phí tham gia chương trình. Bạn có thể xem thể lệ và các điều kiện ưu đãi trước khi đăng nhập.",
          "Điểm, lịch sử đơn và ưu đãi thành viên gắn với tài khoản đặt hàng. Mã QR trên Thẻ ANZ giúp nhân viên được phân quyền tra cứu tài khoản thành viên. Hãy dùng thẻ của chính mình và giữ mã QR riêng tư.",
        ],
      },
      {
        heading: "Cách tính và thời điểm cộng điểm",
        paragraphs: [
          `Cứ ${formatMoney(POINTS_SPEND)} tiền hàng sau giảm giá được 1 điểm. Hệ thống tính theo từng đơn, làm tròn xuống số nguyên và loại phí giao hàng khỏi căn cứ tính điểm. Ví dụ, nếu tiền hàng sau giảm giá là ${formatMoney(exampleAmount)}, bạn nhận ${examplePoints} điểm.`,
          "Điểm được cộng một lần khi đơn chuyển sang Hoàn tất. Chỉ đơn đã hoàn tất mới được cộng điểm. Bạn có thể xem điểm của từng đơn trong mục Đơn hàng và kiểm tra số dư, tiến độ cùng lịch sử tại mục Tích điểm.",
        ],
      },
      {
        heading: "Cách đổi điểm khi đặt hàng trên web",
        paragraphs: [
          "Trong mục Tích điểm hoặc khi đặt hàng, chọn một mức đổi phù hợp với số dư của bạn. Mỗi đơn dùng một mức đổi điểm hoặc một mã ưu đãi. Phần trăm giảm tính trên tiền hàng, trước khi cộng phí giao hàng.",
          "Bạn sẽ thấy số điểm cần dùng, số tiền được giảm và tổng thanh toán trước khi xác nhận. Website trừ điểm khi đặt đơn thành công và hoàn lại điểm đã dùng nếu đơn bị hủy.",
          "Hãy kiểm tra điều kiện riêng, thời hạn nếu có và phạm vi của từng phiếu trong mục Ưu đãi.",
        ],
        links: [{ href: "#uu-dai", label: "Xem các phiếu ưu đãi" }],
      },
      {
        heading: "Giới thiệu bạn bè trên web",
        paragraphs: [
          `Đăng nhập và mở mục Tích điểm để lấy mã giới thiệu riêng hoặc gửi liên kết đăng ký cho bạn bè. Khi một người bạn hoàn tất đăng ký thành viên lần đầu bằng mã của bạn, ANZ MARKET cộng ${REFERRAL_POINTS} điểm vào số dư trên web của bạn. Mỗi tài khoản mới chỉ dùng được một mã của người khác.`,
        ],
        links: [{ href: "#tich-diem", label: "Xem mã giới thiệu của tôi" }],
      },
      {
        heading: "Thẻ tại cửa hàng",
        paragraphs: ["Bạn có thể xem thẻ ảo và số dư tại cửa hàng trong ứng dụng thẻ ANZ Csoport."],
        links: [
          { href: cardPortal, label: "Mở ứng dụng thẻ ANZ Csoport" },
          { href: cardPortal + "/uzletek", label: "Địa chỉ và giờ mở cửa" },
          { href: cardPortal + "/szabalyzat", label: "Thể lệ thẻ tại cửa hàng" },
        ],
      },
      {
        heading: "Hiệu lực và điều chỉnh điểm",
        paragraphs: [
          "Điểm của đơn web được lưu trên tài khoản đã đặt hàng. Bạn có thể kiểm tra số điểm đã tích, đã đổi và được hoàn trong mục Tích điểm.",
          "Nếu điểm hiển thị sai hoặc đơn mua thật được hoàn tiền hay điều chỉnh, bạn có thể yêu cầu đối chiếu theo số tiền hàng còn đủ điều kiện. Quyền hủy, đổi trả, hoàn tiền và các quyền bắt buộc khác của người tiêu dùng được thực hiện theo quy định áp dụng cho giao dịch.",
        ],
      },
      {
        heading: "Dữ liệu thành viên",
        paragraphs: [
          "ANZ MARKET dùng thông tin nhận diện tài khoản khi đăng nhập qua ChatGPT, mã thẻ thành viên, lượt đăng ký bằng mã giới thiệu, dữ liệu đơn hàng và trạng thái ưu đãi để vận hành chương trình, tính điểm và đối chiếu yêu cầu. Thông báo ưu đãi trên điện thoại do bạn bật riêng cho từng thiết bị. Bạn có thể tắt chúng trong phần cài đặt thông báo.",
          "Khi hoàn tất hồ sơ, tên của bạn được dùng trên tài khoản và thẻ ANZ. Email liên hệ và số điện thoại bạn cung cấp dùng để liên hệ khi cần hỗ trợ hồ sơ. Sinh nhật là tùy chọn và chỉ lưu ngày, tháng. Bạn có thể chỉnh sửa thông tin hoặc bỏ ngày và tháng sinh nhật trong mục Thông tin thành viên.",
          "Bạn có thể gửi yêu cầu về dữ liệu cá nhân đến đơn vị vận hành. Theo các điều kiện của GDPR, bạn có thể yêu cầu truy cập, sửa, xóa, hạn chế xử lý, chuyển dữ liệu, phản đối việc xử lý hoặc khiếu nại tới NAIH, cơ quan bảo vệ dữ liệu của Hungary.",
        ],
        links: [{ href: dataRights, label: "NAIH · Quyền về dữ liệu cá nhân" }],
      },
      {
        heading: "Hỗ trợ và khiếu nại",
        paragraphs: [
          "Khi cần đối chiếu điểm hoặc ưu đãi, hãy gửi yêu cầu bằng văn bản đến trụ sở nêu trên. Ghi mã đơn, ngày đặt, nội dung cần kiểm tra và cách liên hệ để nhận phản hồi.",
          "Đối với khiếu nại của người tiêu dùng tại Hungary, thời hạn thông thường để trả lời bằng văn bản là 30 ngày kể từ ngày nhận, trừ khi quy định áp dụng ấn định thời hạn khác. Nếu khiếu nại không được chấp nhận, doanh nghiệp phải nêu lý do. Bạn có thể liên hệ hội đồng hòa giải tiêu dùng có thẩm quyền hoặc dùng các biện pháp pháp lý phù hợp.",
        ],
        links: [
          { href: conciliation, label: "Danh sách hội đồng hòa giải tiêu dùng Hungary" },
          { href: consumerRights, label: "Luật Bảo vệ người tiêu dùng Hungary" },
        ],
      },
      {
        heading: "Thay đổi hoặc kết thúc chương trình",
        paragraphs: [
          "Nếu chương trình thay đổi hoặc kết thúc, ANZ MARKET công bố trước ngày áp dụng và cách xử lý điểm đã cộng hoặc ưu đãi đã xác nhận. Việc xử lý tuân theo điều kiện tại thời điểm phát sinh và các quy định bảo vệ người tiêu dùng. Bạn có thể dừng tham gia bất cứ lúc nào bằng cách ngừng sử dụng chương trình.",
        ],
      },
    ],
  },
  hu: {
    title: "A pontgyűjtő program szabályzata",
    back: "Vissza a pontgyűjtéshez",
    updated: "Frissítve 2026. december 11-én",
    redemptionTitle: "Vásároljon nálunk és spóroljon!",
    redemptionIntro: "Gyűjtött pontjait az alábbi kedvezményekre tudja beváltani:",
    redemptionLine: (points, percent) => `${points} pont = ${percent}% kedvezmény a vásárlás összegéből`,
    trial: `A weboldal bemutató üzemmódban működik. Bejelentkezés után a fiókban ${DEMO_POINTS} mintapont áll rendelkezésre. A próbarendelések, a mintapontok és a próbakupont érintő kedvezmények kizárólag a bemutató felületen használhatók. Az éles programban a rendelések és az ajánlások pontjait külön egyenlegen tartjuk nyilván.`,
    operator: "A program üzemeltetője",
    address: "Székhely",
    taxNumber: "Adószám",
    sections: [
      {
        heading: "A program hatálya és a részvétel",
        paragraphs: [
          "A program az ANZ MARKET weboldalán, ChatGPT-fiókkal bejelentkezve leadott rendelésekre és tagajánlásokra vonatkozik. A programban való részvétel díjmentes. A szabályzat és a kedvezmények feltételei bejelentkezés előtt is megtekinthetők.",
          "A pontok, a rendelési előzmények és a tagi kedvezmények a rendeléshez használt fiókhoz kapcsolódnak. Az ANZ kártya QR-kódjával a jogosult munkatárs megtekintheti a tagsági adatokat. Kérjük, a saját kártyáját használja, és a QR-kódot kezelje bizalmasan.",
        ],
      },
      {
        heading: "A pontok számítása és jóváírása",
        paragraphs: [
          `A kedvezménnyel csökkentett áruérték minden teljes ${forintsInHungarian.format(POINTS_SPEND)} Ft-ja után 1 pont jár. A pontokat rendelésenként, lefelé kerekítve számítjuk. A szállítási díj nem része a pontszámítás alapjának. Például ${forintsInHungarian.format(exampleAmount)} Ft kedvezmény utáni áruérték ${examplePoints} pontot ér.`,
          "A vásárlásért járó pontokat egyszer, a rendelés teljesítésekor írjuk jóvá. A rendelés pontjai a rendelési adatoknál, az egyenleg és az előzmények a pontgyűjtési oldalon tekinthetők meg.",
        ],
      },
      {
        heading: "Pontbeváltás online rendelésnél",
        paragraphs: [
          "A Pontgyűjtés menüpontban vagy a rendelés során válassza ki az egyenlegéből elérhető kedvezményt. Rendelésenként egy pontkedvezmény vagy egy kupon használható fel. A százalékos kedvezményt az áruértékből vonjuk le, a szállítási díj hozzáadása előtt.",
          "A megerősítés előtt láthatja a beváltandó pontokat, a kedvezményt és a fizetendő végösszeget. A pontokat a sikeres rendeléskor vonjuk le. A rendelés törlésekor a beváltott pontokat visszaírjuk a webes egyenlegére.",
          "A kuponok egyedi feltételei, esetleges lejárata és felhasználási köre a Kedvezmények menüpontban található.",
        ],
        links: [{ href: "#uu-dai", label: "Kuponok megtekintése" }],
      },
      {
        heading: "Ismerősök meghívása a weboldalon",
        paragraphs: [
          `Bejelentkezés után a Pontgyűjtés menüpontban találja saját ajánlókódját, és innen küldhet regisztrációs hivatkozást ismerőseinek. Ha egy ismerőse az Ön kódjával fejezi be első tagregisztrációját, ${REFERRAL_POINTS} pontot írunk jóvá az Ön webes egyenlegén. Minden új tag egy másik személy kódját használhatja fel, egyetlen alkalommal.`,
        ],
        links: [{ href: "#tich-diem", label: "Saját ajánlókód megtekintése" }],
      },
      {
        heading: "Bolti törzsvásárlói kártya",
        paragraphs: ["Virtuális kártyáját és bolti pontegyenlegét az ANZ Csoport kártyaalkalmazásában tekintheti meg."],
        links: [
          { href: cardPortal, label: "Az ANZ Csoport kártyaalkalmazása" },
          { href: cardPortal + "/uzletek", label: "Üzletek és nyitvatartás" },
          { href: cardPortal + "/szabalyzat", label: "Bolti kártyaszabályzat" },
        ],
      },
      {
        heading: "A pontok érvényessége és helyesbítése",
        paragraphs: [
          "Az online rendelések pontjait a rendeléshez használt fiókban tartjuk nyilván. A jóváírt, beváltott és visszatérített pontokat a Pontgyűjtés menüpontban tekintheti meg.",
          "Téves pontjóváírás, illetve éles rendelés visszatérítése vagy módosítása esetén a fennmaradó, pontgyűjtésre jogosító áruérték alapján kérhető egyeztetés. Az elállásra, cserére, visszatérítésre és egyéb kötelező fogyasztói jogokra a vásárlásra vonatkozó szabályok irányadók.",
        ],
      },
      {
        heading: "Tagsági adatok",
        paragraphs: [
          "Az ANZ MARKET a bejelentkezéskor kapott fiókazonosító adatokat, a tagsági kódot, az ajánlókóddal történt regisztrációkat, a rendelési adatokat és a kedvezmények állapotát a program működtetéséhez, a pontszámításhoz és a megkeresések egyeztetéséhez használja. Az ajánlatokról szóló értesítéseket eszközönként kapcsolhatja be és ki.",
          "A tagi profil kitöltése után a megadott név a fiókban és az ANZ-kártyán jelenik meg. A megadott e-mail-címet és telefonszámot a profillal kapcsolatos ügyintézés során használjuk. A születésnap megadása önkéntes, csak a napot és a hónapot tároljuk. Az adatok a tagi profilban módosíthatók, a születésnap napja és hónapja törölhető.",
          "Adatvédelmi kérelmével az üzemeltetőhöz fordulhat. A GDPR alkalmazandó feltételei szerint hozzáférést, helyesbítést, törlést, korlátozást és adathordozhatóságot kérhet, tiltakozhat az adatkezelés ellen, illetve panaszt nyújthat be a NAIH-hoz.",
        ],
        links: [{ href: dataRights, label: "NAIH · Érintetti jogok" }],
      },
      {
        heading: "Ügyféltájékoztatás és panaszkezelés",
        paragraphs: [
          "Pontokkal vagy kedvezményekkel kapcsolatos egyeztetés írásban, a fenti székhelyre címezve kérhető. Kérjük, adja meg a rendelésszámot, a rendelés dátumát, a probléma leírását és egy válaszadási elérhetőséget.",
          "Az írásbeli fogyasztói panasz érdemi megválaszolásának általános határideje a beérkezéstől számított 30 nap, az alkalmazandó jogszabályban meghatározott eltéréssel. A panasz elutasítását meg kell indokolni. A fogyasztó az illetékes békéltető testülethez fordulhat, illetve igénybe veheti a rendelkezésére álló jogi eljárásokat.",
        ],
        links: [
          { href: conciliation, label: "Békéltető testületek elérhetőségei" },
          { href: consumerRights, label: "A fogyasztóvédelemről szóló törvény" },
        ],
      },
      {
        heading: "A program módosítása vagy lezárása",
        paragraphs: [
          "A program módosítása vagy lezárása esetén az ANZ MARKET előzetesen közzéteszi az alkalmazás kezdőnapját és a már jóváírt pontok, illetve visszaigazolt kedvezmények kezelését. Ezekre a keletkezésükkor alkalmazandó feltételek és a fogyasztóvédelmi szabályok irányadók. A program használatát bármikor abbahagyhatja.",
        ],
      },
    ],
  },
};

export function LoyaltyTerms({ demo }: { demo: boolean }) {
  const [language, setLanguage] = useState<Language>("vi");
  const copy = terms[language];

  return (
    <article className="page-section loyalty-terms" lang={language} aria-labelledby="loyalty-terms-title">
      <div className="loyalty-terms-toolbar">
        <a className="button button-outline" href="#tich-diem">{copy.back}</a>
        <div className="loyalty-terms-languages" role="group" aria-label={language === "vi" ? "Ngôn ngữ thể lệ" : "A szabályzat nyelve"}>
          <button type="button" className="category-chip" lang="vi" aria-pressed={language === "vi"} onClick={() => setLanguage("vi")}>Tiếng Việt</button>
          <button type="button" className="category-chip" lang="hu" aria-pressed={language === "hu"} onClick={() => setLanguage("hu")}>Magyar</button>
        </div>
      </div>
      <header className="section-heading loyalty-terms-header">
        <div><h1 id="loyalty-terms-title">{copy.title}</h1><p><time dateTime="2026-12-11">{copy.updated}</time></p></div>
      </header>
      {demo && <p className="loyalty-terms-notice">{copy.trial}</p>}
      <div className="panel loyalty-terms-content">
        <section>
          <h2>{copy.redemptionTitle}</h2>
          <p>{copy.redemptionIntro}</p>
          <ul className="loyalty-terms-tiers">{pointRewards.map(({ pointsCost, percent }) =>
            <li key={pointsCost}>{copy.redemptionLine(pointsCost, percent)}</li>
          )}</ul>
        </section>
        <section>
          <h2>{copy.operator}</h2>
          <p><strong>{operator.name}</strong></p>
          <dl className="loyalty-terms-operator">
            <dt>{copy.address}</dt><dd>{operator.address}</dd>
            <dt>{copy.taxNumber}</dt><dd>{operator.taxNumber}</dd>
          </dl>
        </section>
        {copy.sections.map(({ heading, paragraphs, links }) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {links && <ul className="loyalty-terms-links">{links.map(({ href, label }) => (
              <li key={href}><a href={href} target={href.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer">{label}</a></li>
            ))}</ul>}
          </section>
        ))}
      </div>
    </article>
  );
}
