import React from 'react'
import PlatformHero from "@/app/services/mobile-app/cross-platform/PlatformHero";
import PowerCodeBase from "@/app/services/mobile-app/cross-platform/PowerCodeBase";
import EnterpriseGrade from "@/app/services/mobile-app/cross-platform/EnterpriseGrade";

const Page = () => {
	return (
		<main className="text-black pt-24 md:pt-28 pb-16 md:pb-section-gap px-4 sm:px-6 md:px-8 max-w-container-max mx-auto flex flex-col gap-16 md:gap-section-gap">
			<PlatformHero />
			<PowerCodeBase />
			<EnterpriseGrade />
		</main>
	)
}
export default Page
