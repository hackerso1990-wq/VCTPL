import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Cpu,
  Layers,
  GitBranch,
  Terminal,
  User,
  Menu,
  ArrowUpRight,
  Sun,
  Moon,
  Shield,
  ArrowLeft,
} from "lucide-react";

export interface Navigation5Props {
  className?: string;
}

export function Navigation5({ className }: Navigation5Props) {
  const { theme, toggleTheme, direction } = useTheme();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleSmoothScroll = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(`/#${targetId}`);
    }
  };

  return (
    <header className={cn("sticky top-0 z-50 w-full py-3 sm:py-4 transition-all duration-200 pointer-events-none", className)}>
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 sm:px-6">
        {/* Floating Navbar Pill */}
        <div className="flex h-16 w-full max-w-4xl items-center justify-between gap-2 rounded-full border border-neutral-200 bg-white/95 px-4 shadow-sm backdrop-blur-md md:max-w-5xl md:px-6 dark:border-neutral-800 dark:bg-neutral-950/95 pointer-events-auto">
          {/* Logo Section */}
          <Link to="/" className="flex items-center gap-2.5">
            <div className="text-primary dark:text-primary flex h-8 w-8 items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-6 fill-current"
              >
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white">
              VCTP
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:block">
            <NavigationMenu
              className={cn(
                "static",
                // Position the viewport wrapper to be full-width relative to the navbar container
                "[&>div:last-child]:inset-x-0 [&>div:last-child]:top-full [&>div:last-child]:w-full",
                // Custom viewport styling for the "island" look
                "[&_[data-slot=navigation-menu-viewport]]:mx-auto [&_[data-slot=navigation-menu-viewport]]:-mt-6 [&_[data-slot=navigation-menu-viewport]]:max-w-7xl [&_[data-slot=navigation-menu-viewport]]:ring-0",
                "[&_[data-slot=navigation-menu-viewport]]:rounded-[2.5rem] [&_[data-slot=navigation-menu-viewport]]:border [&_[data-slot=navigation-menu-viewport]]:border-neutral-200 dark:[&_[data-slot=navigation-menu-viewport]]:border-neutral-800",
                "[&_[data-slot=navigation-menu-viewport]]:bg-white [&_[data-slot=navigation-menu-viewport]]:shadow-2xl dark:[&_[data-slot=navigation-menu-viewport]]:bg-neutral-950",
                // Viewport smooth animations
                "[&_[data-slot=navigation-menu-viewport]]:transition-all [&_[data-slot=navigation-menu-viewport]]:duration-300 [&_[data-slot=navigation-menu-viewport]]:ease-in-out",
                "[&_[data-slot=navigation-menu-viewport]]:data-open:fade-in-0 [&_[data-slot=navigation-menu-viewport]]:data-closed:fade-out-0",
                "[&_[data-slot=navigation-menu-viewport]]:data-open:zoom-in-100 [&_[data-slot=navigation-menu-viewport]]:data-closed:zoom-out-100",
              )}
            >
              <NavigationMenuList className="gap-1">
                {/* Item 1: الرئيسية */}
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <Link
                      to="/"
                      className="rounded-full bg-transparent px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                    >
                      الرئيسية
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                {/* Item 2: عن المنصة */}
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <a
                      href="#how-it-works-section"
                      onClick={(e) => handleSmoothScroll(e, 'how-it-works-section')}
                      className="rounded-full bg-transparent px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                    >
                      عن المنصة
                    </a>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                {/* Item 3: بيئة التدريب with Badge */}
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <Link
                      to="/library"
                      className="flex items-center gap-2 rounded-full bg-transparent px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                    >
                      بيئة التدريب
                      <Badge
                        variant="secondary"
                        className="bg-primary text-primary-foreground hover:bg-primary dark:bg-primary/20 dark:text-primary dark:hover:bg-primary/20 h-4 rounded-full px-1.5 text-[10px]"
                      >
                        معامل
                      </Badge>
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                {/* Item 4: Mega-menu (المميزات) */}
                <NavigationMenuItem>
                  <NavigationMenuTrigger className="h-auto rounded-full bg-transparent px-4 py-2 text-sm font-medium text-neutral-600 transition-all hover:bg-neutral-100/50 hover:text-neutral-900 focus:bg-transparent data-[state=open]:bg-neutral-100/80 dark:text-neutral-400 dark:hover:bg-neutral-800/50 dark:hover:text-neutral-50 dark:data-[state=open]:bg-neutral-800/80">
                    المميزات
                  </NavigationMenuTrigger>
                  <NavigationMenuContent className="p-0">
                    <div className="grid w-5xl grid-cols-4 gap-6 divide-x divide-neutral-100 px-10 py-10 dark:divide-neutral-900">
                      {/* Column 1: Compute Engine / Labs */}
                      <div className="flex flex-col px-2">
                        <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-900">
                          <Cpu className="h-5 w-5 text-neutral-700 dark:text-neutral-300" />
                        </div>
                        <h4 className="mb-1 text-sm font-medium text-neutral-900 dark:text-neutral-50">
                          المختبرات التفاعلية
                        </h4>
                        <p className="mb-3 text-sm tracking-tight text-neutral-500 dark:text-neutral-400">
                          بيئات سحابية معزولة بتقنيات Docker Cgroups وطرفية Web PTY مباشرة في المتصفح.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Link to="/library">
                            <Button
                              variant="outline"
                              className="h-7 gap-1.5 rounded-full px-3 text-xs text-neutral-700 dark:text-neutral-300"
                            >
                              <Layers className="h-3.5 w-3.5" />
                              حاويات Cgroups
                            </Button>
                          </Link>
                          <Link to="/library">
                            <Button
                              variant="outline"
                              className="h-7 gap-1.5 rounded-full px-3 text-xs text-neutral-700 dark:text-neutral-300"
                            >
                              <Terminal className="h-3.5 w-3.5" />
                              Web PTY
                            </Button>
                          </Link>
                          <a
                            href="#simulator-section"
                            onClick={(e) => handleSmoothScroll(e, 'simulator-section')}
                          >
                            <Button
                              variant="outline"
                              className="h-7 gap-1.5 rounded-full px-3 text-xs text-neutral-700 dark:text-neutral-300"
                            >
                              <GitBranch className="h-3.5 w-3.5" />
                              محاكي TCP
                            </Button>
                          </a>
                        </div>
                      </div>

                      {/* Column 2: المسارات التدريبية */}
                      <div className="flex flex-col gap-3 pl-6">
                        <h4 className="mb-1 text-xs text-neutral-400 uppercase dark:text-neutral-500">
                          المسارات التدريبية
                        </h4>
                        <Link
                          to="/courses/self-linux"
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          أساسيات لينكس والشبكات
                        </Link>
                        <Link
                          to="/courses/csec101"
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          أمن تطبيقات الويب (OWASP)
                        </Link>
                        <Link
                          to="/courses/csec201"
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          اختبار الاختراق والقرصنة
                        </Link>
                        <Link
                          to="/courses/csec301"
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          التحقيق الجنائي الرقمي والـ SOC
                        </Link>
                      </div>

                      {/* Column 3: المصادر والمكتبة */}
                      <div className="flex flex-col gap-3 pl-6">
                        <h4 className="mb-1 text-xs text-neutral-400 uppercase dark:text-neutral-500">
                          المصادر والمكتبة
                        </h4>
                        <Link
                          to="/library"
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          المكتبة المركزية والمقررات
                        </Link>
                        <Link
                          to="/explore"
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          استكشاف المقررات المعتمدة
                        </Link>
                        <a
                          href="#simulator-section"
                          onClick={(e) => handleSmoothScroll(e, 'simulator-section')}
                          className="text-sm font-medium tracking-tight text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                        >
                          محاكي بروتوكول TCP المباشر
                        </a>
                      </div>

                      {/* Column 4: Featured Card */}
                      <div className="flex flex-col pl-6">
                        <h4 className="mb-4 text-xs text-neutral-400 uppercase dark:text-neutral-500">
                          كلية الهندسة والحاسوب
                        </h4>
                        <Link
                          to="/library"
                          className="group ring-primary/50 relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 ring transition-all"
                        >
                          <div className="from-primary/5 dark:from-primary/10 absolute inset-0 bg-gradient-to-br via-transparent to-transparent group-hover:opacity-100" />
                          <div className="absolute inset-0 -z-10 bg-neutral-100 dark:bg-neutral-900" />

                          <div>
                            <Badge
                              variant="outline"
                              className="border-primary text-primary dark:border-primary dark:text-primary mb-3 bg-white dark:bg-neutral-950"
                            >
                              الجامعة اليمنية
                            </Badge>
                            <h4 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-neutral-50">
                              مقررات معتمدة أكاديمياً
                            </h4>
                            <p className="text-sm tracking-tight text-neutral-600 dark:text-neutral-400">
                              تدريبات عملية ومشاريع تتماشى مع أطر NICE و MITRE العالمية.
                            </p>
                          </div>

                          <div className="text-primary dark:text-primary mt-4 flex items-center text-sm font-medium">
                            تصفح المقررات{" "}
                            <ArrowUpRight className="ml-1 size-4 transition-transform group-hover:translate-x-1" />
                          </div>
                        </Link>
                      </div>
                    </div>
                  </NavigationMenuContent>
                </NavigationMenuItem>

                {/* Item 5: استكشاف المقررات */}
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <Link
                      to="/explore"
                      className="rounded-full bg-transparent px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
                    >
                      استكشاف المقررات
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          </div>

          {/* Action Icons Section */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 md:flex">
              {/* Theme Toggle Button */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'تبديل للوضع الفاتح' : 'تبديل للوضع الداكن'}
                title={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
                className="rounded-full text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                {theme === 'dark' ? (
                  <Sun className="size-4.5" />
                ) : (
                  <Moon className="size-4.5" />
                )}
              </Button>

              {/* User Account / Dashboard shortcut icon */}
              <Link to={isAuthenticated ? "/student/dashboard" : "/login"}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="الحساب الجامعي"
                  title={isAuthenticated ? "لوحة التحكم" : "تسجيل الدخول"}
                  className="rounded-full text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                >
                  <User className="size-4.5" />
                </Button>
              </Link>
            </div>

            {/* Main Action Button (Login / Dashboard) */}
            <Link to={isAuthenticated ? "/student/dashboard" : "/login"}>
              <Button className="bg-primary hover:bg-primary dark:bg-primary dark:hover:bg-primary hidden rounded-full px-6 font-semibold text-white md:block">
                {isAuthenticated ? "لوحة التحكم" : "تسجيل الدخول"}
              </Button>
            </Link>

            {/* Mobile Menu Trigger & Drawer */}
            <div className="lg:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full text-neutral-700 dark:text-neutral-300"
                    aria-label="القائمة الرئيسية"
                  >
                    <Menu className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side={direction === 'rtl' ? 'left' : 'right'}
                  className="flex w-[300px] flex-col gap-6 p-6 dark:bg-neutral-950"
                >
                  <div className="flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2">
                      <div className="text-primary dark:text-primary flex h-8 w-8 items-center justify-center">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-6 fill-current"
                        >
                          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                        </svg>
                      </div>
                      <span className="text-lg font-bold text-neutral-900 dark:text-white">
                        VCTP
                      </span>
                    </Link>

                    {/* Mobile Theme Toggle */}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={toggleTheme}
                      className="rounded-full text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                    >
                      {theme === 'dark' ? (
                        <Sun className="size-4" />
                      ) : (
                        <Moon className="size-4" />
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-col gap-4 text-right">
                    <Link
                      to="/"
                      className="text-base font-medium text-neutral-900 dark:text-neutral-50"
                    >
                      الرئيسية
                    </Link>

                    <a
                      href="#how-it-works-section"
                      onClick={(e) => handleSmoothScroll(e, 'how-it-works-section')}
                      className="text-base font-medium text-neutral-900 dark:text-neutral-50"
                    >
                      عن المنصة
                    </a>

                    <div className="flex items-center justify-between">
                      <Link
                        to="/library"
                        className="text-base font-medium text-neutral-900 dark:text-neutral-50"
                      >
                        بيئة التدريب
                      </Link>
                      <Badge
                        variant="secondary"
                        className="bg-primary text-primary dark:bg-primary/20 dark:text-primary"
                      >
                        معامل
                      </Badge>
                    </div>

                    <Accordion type="single" collapsible className="w-full">
                      <AccordionItem value="solutions" className="border-none">
                        <AccordionTrigger className="justify-between py-0 text-base font-medium text-neutral-900 hover:no-underline dark:text-neutral-50">
                          المميزات والمحتوى
                        </AccordionTrigger>
                        <AccordionContent className="mt-1 flex !h-auto flex-col gap-3 border-r border-neutral-200 pb-0 pr-4 text-base font-medium dark:border-neutral-800 [&_a]:no-underline">
                          <div className="flex flex-col gap-2 pt-4">
                            <span className="text-xs text-neutral-400 uppercase">
                              المختبرات
                            </span>
                            <Link
                              to="/library"
                              className="hover:text-primary dark:hover:text-primary text-sm font-medium tracking-tight text-neutral-600 dark:text-neutral-300"
                            >
                              حاويات Docker Cgroups
                            </Link>
                            <a
                              href="#simulator-section"
                              onClick={(e) => handleSmoothScroll(e, 'simulator-section')}
                              className="hover:text-primary dark:hover:text-primary text-sm font-medium tracking-tight text-neutral-600 dark:text-neutral-300"
                            >
                              محاكي بروتوكول TCP
                            </a>
                          </div>
                          <div className="mt-2 flex flex-col gap-2">
                            <span className="text-xs text-neutral-400 uppercase">
                              المسارات المعتمدة
                            </span>
                            <Link
                              to="/courses/self-linux"
                              className="hover:text-primary dark:hover:text-primary text-sm font-medium tracking-tight text-neutral-600 dark:text-neutral-300"
                            >
                              أساسيات لينكس والشبكات
                            </Link>
                            <Link
                              to="/courses/csec101"
                              className="hover:text-primary dark:hover:text-primary text-sm font-medium tracking-tight text-neutral-600 dark:text-neutral-300"
                            >
                              أمن تطبيقات الويب OWASP
                            </Link>
                            <Link
                              to="/courses/csec201"
                              className="hover:text-primary dark:hover:text-primary text-sm font-medium tracking-tight text-neutral-600 dark:text-neutral-300"
                            >
                              اختبار الاختراق والقرصنة
                            </Link>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>

                    <Link
                      to="/explore"
                      className="text-base font-medium text-neutral-900 dark:text-neutral-50"
                    >
                      استكشاف المقررات
                    </Link>
                  </div>

                  <div className="mt-auto flex flex-col gap-3">
                    <Link to={isAuthenticated ? "/student/dashboard" : "/login"}>
                      <Button className="bg-primary hover:bg-primary w-full rounded-full text-white">
                        {isAuthenticated ? "لوحة التحكم" : "تسجيل الدخول"}
                      </Button>
                    </Link>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
