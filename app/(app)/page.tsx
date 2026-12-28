import { HomeGoals, HomeToday } from "@/components/home/home-blocks";
import { PageTitle } from "@/components/page-title";

/** Routine, money tiles and projects in progress come in later stages. */
export default function HomePage() {
  return (
    <>
      <PageTitle>Главная</PageTitle>
      <HomeGoals />
      <HomeToday />
    </>
  );
}
