import { getIntegration, liveIntegration, type IntegrationProvider } from "@udo/shared/integrations";
import { createServiceClient } from "@/lib/supabase/service";

/** Keys and settings of an integration that is switched on, else null. */
export const live = (provider: IntegrationProvider) => liveIntegration(createServiceClient(), provider);

/** The same, also when it is switched off. */
export const saved = (provider: IntegrationProvider) => getIntegration(createServiceClient(), provider);
