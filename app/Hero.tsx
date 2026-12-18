import React from 'react'
import InteractiveLogo from "@/components/InteractiveLogo";

const Hero = () => {
	return (
		<section className='px-4 sm:px-6 md:px-12 lg:px-16 text-black'>
			<div className='h-20 md:h-24'>

			</div>
			<div className='grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-6 mt-8 md:mt-12'>
				<div className='mt-4 md:mt-12 mr-0 md:mr-24 flex flex-col justify-start max-w-5xl mx-auto space-y-6 md:space-y-10'>
						<h1 className='font-bold font-serif text-3xl sm:text-4xl lg:text-5xl leading-tight'>
							Precision in Execution. <br />
							Vision in Strategy.
						</h1>
					<div className='mx-auto'>
						<p className='text-sm sm:text-base text-gray-600'>
							We engineer digital architecture. Bridging the gap between robust publishing systems, cutting-edge digital design, and cohesive brand identities for modern enterprises.
						</p>
					</div>
					<div className='flex flex-wrap gap-3'>
						<button className='bg-tertiary-container text-white shimmer-btn transition-transform duration-300 hover:glass-panel rounded-full hover:scale-105 active:scale-95 cursor-pointer px-4 py-2'>
							Start Your Project
						</button>
						<button className='text-on-primary-fixed-variant glass-card hover:shadow-lg transition-transform duration-300 ease-in-out hover:scale-105 active:scale-95 hover:text-on-primary-container rounded-full hover:bg-on-primary-container cursor-pointer px-4 py-2'>
							View Portfolio
						</button>
					</div>
				</div>
				<div className='flex justify-center md:justify-end'>
					<img src='/heroimg.jpg' alt='hero-img showing a realistic wierd frame' className='w-full max-w-[500px] h-auto max-h-[450px] object-cover rounded-lg'/>
				</div>
			</div>
		</section>
	)
}
export default Hero
