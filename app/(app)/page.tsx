import { HomeGoals, HomeToday } from "@/components/home/home-blocks";
import { HomeRoutine } from "@/components/home/home-routine";
import { PageTitle } from "@/components/page-title";

/** Money tiles and projects in progress come in later stages. */
export default function HomePage() {
  return (
    <>
      <PageTitle>Главная</PageTitle>
      <HomeGoals />
      <HomeToday />
      <HomeRoutine />
    </>
  );
}
