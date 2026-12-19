import { seedCategories } from "./category.seed.js";
import { seedJobs } from "./jobs.seed.js";
import { getSeedCredentials } from "./seed.config.js";
import { isDirectExecution, runSeedCli } from "./seed.utils.js";
import { seedSkills } from "./skills.seed.js";
import { seedUsers } from "./users.seed.js";

export interface SeedSummary {
  categories: number;
  skills: number;
  users: number;
  companies: number;
  jobs: number;
}

export const runSeed = async (): Promise<SeedSummary> => {
  const credentials = getSeedCredentials();

  const categoriesBySlug = await seedCategories();
  const skillsBySlug = await seedSkills();
  const { usersByEmail, companiesByName } = await seedUsers(
    credentials,
    categoriesBySlug,
    skillsBySlug,
  );
  const jobs = await seedJobs(companiesByName, categoriesBySlug, skillsBySlug);

  const summary: SeedSummary = {
    categories: categoriesBySlug.size,
    skills: skillsBySlug.size,
    users: usersByEmail.size,
    companies: companiesByName.size,
    jobs: jobs.length,
  };

  console.log(
    `[seed] Complete — categories: ${summary.categories}, skills: ${summary.skills}, users: ${summary.users}, companies: ${summary.companies}, jobs: ${summary.jobs}.`,
  );

  return summary;
};

if (isDirectExecution(import.meta.url)) {
  void runSeedCli("all", async () => {
    await runSeed();
  });
}
