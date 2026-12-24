"use client";

import React, {startTransition, useEffect, useState} from "react";
import Link from "next/link";
import Image from "next/image";
import {usePathname, useRouter} from "next/navigation";
import {Menu, X} from "lucide-react";

type NavLink = {
    name: string;
    href: string;
    sectionId?: string;
};

const navLinks: NavLink[] = [
    {name: "Home", href: "/"},
    {name: "Why Choose Us", href: "/#whychoose", sectionId: "whychoose"},
    {name: "Team", href: "/#team", sectionId: "team"},
    {
        name: "Achievements",
        href: "/#achievements",
        sectionId: "achievements",
    },
    {name: "Alumni", href: "/#alumni", sectionId: "alumni"},
    {name: "Debate Timer", href: "/debate-timer"},
    {name: "Session", href: "/session"},
    {name: "Equity", href: "/equity"},
    {name: "Gallery", href: "/gallery"},
    {name: "Apply 2026", href: "/recruit"},
    {name: "Login", href: "/login"},
];

const Navbar = () => {
    const router = useRouter();
    const pathname = usePathname();
    const shouldHideNavbar = pathname?.startsWith("/dashboard");
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    // Close mobile menu when route changes
    useEffect(() => {
        startTransition(() => setIsMenuOpen(false));
    }, [pathname]);

    // Prevent background scroll when mobile menu is open
    useEffect(() => {
        if (!isMenuOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [isMenuOpen]);

    const scrollToSection = (sectionId: string) => {
        const el = document.getElementById(sectionId);
        if (!el) return false;
        el.scrollIntoView({behavior: "smooth", block: "start"});
        return true;
    };

    const handleNavClick = (
        event: React.MouseEvent<HTMLAnchorElement>,
        link: NavLink,
    ) => {
        if (!link.sectionId) {
            setIsMenuOpen(false);
            return;
        }

        event.preventDefault();
        setIsMenuOpen(false);

        if (pathname === "/") {
            let tries = 0;
            const tryScroll = () => {
                if (scrollToSection(link.sectionId as string) || tries > 24) {
                    window.history.replaceState(
                        null,
                        "",
                        `/#${link.sectionId}`,
                    );
                    return;
                }
                tries += 1;
                window.requestAnimationFrame(tryScroll);
            };

            tryScroll();
            return;
        }

        router.push(`/#${link.sectionId}`);
    };

    if (shouldHideNavbar) {
        return null;
    }

    return (
        <header
            className={`fixed top-0 w-full px-4 sm:px-6 py-3 md:px-12 md:py-4 [padding-top:max(0.75rem,env(safe-area-inset-top))] z-[999] border-b border-white/5 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isMenuOpen
                    ? "h-screen bg-black/90 backdrop-blur-2xl"
                    : pathname === "/recruit"
                      ? "bg-black/90 backdrop-blur-md"
                      : "bg-black/55 backdrop-blur-md"
            }`}
        >
            <nav className="w-full flex items-center justify-between">
                <Link
                    href="/"
                    onClick={(e) => {
                        if (pathname === "/") {
                            e.preventDefault();
                            window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                        setIsMenuOpen(false);
                    }}
                    className="flex items-center gap-2 font-light tracking-widest text-xl uppercase text-white whitespace-nowrap"
                >
                    <Image
                        src="/logo.png"
                        alt="Debsoc Logo"
                        width={972}
                        height={1190}
                        style={{width: "28px", height: "auto"}}
                        className="object-contain"
                    />
                    DEBSOC
                </Link>

                <div className="hidden xl:flex items-center gap-6">
                    {navLinks.map((link) => (
                        <Link
                            key={link.name}
                            href={link.href}
                            onClick={(event) => handleNavClick(event, link)}
                            className={
                                link.href === "/recruit"
                                    ? "rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] md:text-xs text-white hover:bg-white/20 uppercase tracking-widest transition-colors font-light"
                                    : "text-[10px] md:text-xs text-zinc-400 hover:text-white uppercase tracking-widest transition-colors font-light"
                            }
                        >
                            {link.name}
                        </Link>
                    ))}
                </div>

                <div className="xl:hidden flex items-center gap-4">
                    {!isMenuOpen && pathname !== "/recruit" ? (
                        <Link
                            href="/recruit"
                            aria-label="Apply for Recruitment 2026"
                            className="relative inline-flex min-h-9 items-center after:absolute after:-inset-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] md:text-xs text-white hover:bg-white/20 uppercase tracking-widest transition-colors font-light"
                        >
                            Apply
                        </Link>
                    ) : null}
                    <button
                        type="button"
                        aria-label={isMenuOpen ? "Close menu" : "Open menu"}
                        aria-expanded={isMenuOpen}
                        onClick={() => setIsMenuOpen((prev) => !prev)}
                        className="text-white opacity-80 hover:opacity-100 transition-opacity"
                    >
                        {isMenuOpen ? (
                            <X size={24} strokeWidth={1.5} />
                        ) : (
                            <Menu size={24} strokeWidth={1.5} />
                        )}
                    </button>
                </div>
            </nav>

            <div
                className={`xl:hidden overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isMenuOpen
                        ? "max-h-[calc(100dvh-64px)] opacity-100 mt-6 pointer-events-auto"
                        : "max-h-0 opacity-0 mt-0 pointer-events-none"
                }`}
            >
                <div className="h-full overflow-y-auto pb-8">
                    <div className="border border-white/15 bg-black/65 backdrop-blur-2xl">
                        {navLinks.map((link) => (
                            <Link
                                key={`mobile-${link.name}`}
                                href={link.href}
                                onClick={(event) => handleNavClick(event, link)}
                                className="block py-4 px-3 border-b border-white/10 last:border-b-0 text-sm text-zinc-100 hover:text-white uppercase tracking-widest transition-colors font-light"
                            >
                                {link.name}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default Navbar;
