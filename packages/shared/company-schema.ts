import { z } from "zod";
import { DEFAULT_COMPANY, isEntityCode, isIban, isPhone, SOCIAL_NETWORKS, tidyEntityCode, tidyIban, tidyPhone, type CompanyProfile, type SocialNetwork } from "./company";

const text = (max = 200) => z.string().trim().max(max, "Задовгий текст");
const required = (max = 200) => text(max).min(1, "Заповніть це поле");
/** May be empty. `tidy` corrects how it is written before the check. */
const optional = (check: (v: string) => boolean, message: string, tidy: (v: string) => string) =>
  z.string().transform(tidy).pipe(text(60).refine((v) => !v || check(v), message));
const isEmail = (v: string) => z.string().email().safeParse(v).success;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Час у форматі 10:00");
const day = z.number().int().min(1).max(7);

/** A public file in Supabase storage. The API also checks that the storage is the project's own. */
const storedImage = z.string().url().refine((v) => new URL(v).pathname.startsWith("/storage/v1/object/public/"), "Невідома адреса зображення карти");

// Rows left empty are dropped after the checks, so that an error keeps the number of its row.
export const CompanySchema = z.object({
  phones: z.array(optional(isPhone, "Перевірте номер: після +380 має бути рівно 9 цифр", tidyPhone)).max(10).transform((list) => list.filter(Boolean)),
  emails: z.array(text().refine((v) => !v || isEmail(v), "Перевірте email")).max(10).transform((list) => list.filter(Boolean)),
  socials: z.array(z.object({
    network: z.enum(Object.keys(SOCIAL_NETWORKS) as [SocialNetwork, ...SocialNetwork[]]),
    url: text(300).refine((v) => !v || /^https:\/\/[^\s/]+\.[^\s/]+/.test(v), "Посилання має починатися з https://"),
  })).max(12).transform((list) => list.filter((s) => s.url)),
  entities: z.array(z.object({
    name: required(),
    code: optional(isEntityCode, "8 цифр (ЄДРПОУ) або 10 цифр (РНОКПП)", tidyEntityCode),
    address: text(),
    iban: optional(isIban, "Перевірте IBAN: UA і 27 цифр", tidyIban),
    bank: text(),
    signatory: text(80),
    showOnSite: z.boolean(),
    forInvoices: z.boolean(),
  })).max(10)
    .refine((list) => list.filter((e) => e.forInvoices).length === 1, "Оберіть одну юридичну особу для рахунків"),
  address: z.object({ uk: required(), latin: required(), office: text(20) }),
  hours: z.array(z.object({ from: day, to: day, open: time, close: time })
    .refine((h) => h.from <= h.to, { message: "Перший день має бути раніше за останній", path: ["to"] })
    .refine((h) => h.open < h.close, { message: "Час закриття має бути пізніше", path: ["close"] })).max(7),
  location: z.object({ lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180) }),
  mapImage: storedImage.nullable(),
}).refine(
  // The built-in picture shows the default place only.
  (c) => c.mapImage || (c.location.lat === DEFAULT_COMPANY.location.lat && c.location.lng === DEFAULT_COMPANY.location.lng),
  { message: "Немає зображення карти для цього місця", path: ["mapImage"] },
) satisfies z.ZodType<CompanyProfile>;
