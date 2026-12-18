type TTriggerClass = "dropdown-trigger";

type TChevronClass = "dropdown-chevron";

type TFilterHeight = "32px";

type THasPopup = "listbox";

type TOpenCss =
    `.dropdown-trigger[aria-expanded=true]{border-color:rgb(var(--accent))}${
        ".dropdown-trigger[aria-expanded=true] .dropdown-chevron"
    }{transform:rotate(180deg)}`;

export type {
    TChevronClass,
    TFilterHeight,
    THasPopup,
    TOpenCss,
    TTriggerClass,
};
