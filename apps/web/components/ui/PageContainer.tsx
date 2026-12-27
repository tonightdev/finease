import React from "react";
import { cn } from "@/lib/utils";
import { LoadNotice } from "@/components/ui/LoadNotice";

interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className,
  noPadding = false,
}) => {
  return (
    <div
      className={cn(
        "mx-auto max-w-7xl w-full pb-[calc(env(safe-area-inset-bottom)+6rem)] lg:pb-12 space-y-3",
        !noPadding && "px-3 sm:px-6 lg:px-8",
        className,
      )}
    >
      <LoadNotice />
      {children}
    </div>
  );
};

export default PageContainer;
