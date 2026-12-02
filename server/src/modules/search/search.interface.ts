export type SearchSort = "newest" | "oldest" | "salary_desc" | "popular";
export type SearchWorkMode = "remote" | "onsite";

export interface SearchJobFilters {
  keyword?: string;
  location?: string;
  employmentType?: string;
  categoryId?: string;
  skillIds?: string[];
  experienceLevel?: string;
  workMode?: SearchWorkMode;
  sort?: SearchSort;
}
