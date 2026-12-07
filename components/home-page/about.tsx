export default async function About() {
    return (
        <div>
            {/* About Section */}
            <section id="about" className="py-20 bg-gray-50">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">
                        Built by Tax Professionals, <span className="pink-text">For Tax Professionals</span>
                    </h2>
                    <p className="text-lg text-gray-700 mb-6">
                        Pink Carbon was born from the frustration of managing hundreds of tax returns during busy season. We
                        understand the chaos, the client calls, and the sleepless nights wondering if anything fell through
                        the cracks.
                    </p>
                    <p className="text-lg text-gray-700">
                        Our mission is simple: give tax professionals the tools they need to run efficient, stress-free
                        practices while keeping clients happy and informed throughout the process.
                    </p>
                </div>
            </section>
        </div>
    );
}
