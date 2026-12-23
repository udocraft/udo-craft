import { useEffect, useState } from "react";
import { DEFAULT_COMPANY, fetchCompany, type CompanyProfile } from "./company";

/** Company details for texts in client components. Shows the defaults until they load, or if they cannot. */
export function useCompany(): CompanyProfile {
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  useEffect(() => {
    let active = true;
    fetchCompany().then((c) => { if (active) setCompany(c); }).catch(() => {});
    return () => { active = false; };
  }, []);
  return company;
}
