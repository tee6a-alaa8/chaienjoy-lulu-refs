import { ICON_PATHS } from './brand-icons.js';
// رسومات كارت لولو: كوب البوبل (الختم) وأيقونات البراند الأربعة. مشترك بين المتصفح (public/js/art.js) والسيرفر (بطاقة المحفظة).
// نفس الملف يستخدمه سكربت رسم صور Apple Wallet (scripts/render-assets.js).

// كوب CHA i ENJOY: كوب شفاف، غطاء قبة، قصبة بسدادة قلب، ولؤلؤ البوبل
// state: 'full' | 'empty' | 'next'  — tone: 'light' (على كريمي) | 'dark' (على بني محروق)
export function cupSvg(state = 'full', tone = 'light', size = 44) {
  const ink = tone === 'dark' ? '#FFF8EE' : '#4A2A17';
  const h = Math.round(size * 46 / 38);
  if (state !== 'full') {
    const op = state === 'next' ? 0.9 : (tone === 'dark' ? 0.55 : 0.4);
    return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
      <g fill="none" stroke="${ink}" stroke-opacity="${op}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${state === 'next' ? '0' : '2.6 2.4'}">
        <path d="M23 3.5 21 14"/>
        <path d="M6.5 16.5c0-4.6 5.6-7 12.5-7s12.5 2.4 12.5 7z"/>
        <path d="M7.5 16.5h23L27 41.2a3 3 0 0 1-3 2.6H14a3 3 0 0 1-3-2.6z"/>
      </g>
      ${state === 'next' ? `<path d="M19 33.6s-4.2-2.6-4.2-5.4a2.3 2.3 0 0 1 4.2-1.3 2.3 2.3 0 0 1 4.2 1.3c0 2.8-4.2 5.4-4.2 5.4z" fill="${ink}" fill-opacity=".35"/>` : ''}
    </svg>`;
  }
  return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
    <defs>
      <linearGradient id="tea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3C38F"/><stop offset="1" stop-color="#D98A4E"/></linearGradient>
    </defs>
    <path d="M23.2 1.5 21.2 15" stroke="#4A2A17" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M23.2 1.5 21.2 15" stroke="#FFC46B" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M23.9 6.1s-3.6-2.1-3.6-4.5a1.95 1.95 0 0 1 3.6-1.1 1.95 1.95 0 0 1 3.6 1.1c0 2.4-3.6 4.5-3.6 4.5z" fill="#F07A8C" stroke="#4A2A17" stroke-width=".7"/>
    <path d="M6.5 16.5c0-4.6 5.6-7 12.5-7s12.5 2.4 12.5 7z" fill="#FFFDF8" stroke="#4A2A17" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M7.5 16.5h23L27 41.2a3 3 0 0 1-3 2.6H14a3 3 0 0 1-3-2.6z" fill="#FFFDF8" stroke="#4A2A17" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M9.1 21h19.8l-2.8 20a2 2 0 0 1-2 1.7h-10.2a2 2 0 0 1-2-1.7z" fill="url(#tea)"/>
    <g fill="#4A2A17"><circle cx="14.6" cy="39.4" r="1.6"/><circle cx="18.6" cy="40.2" r="1.6"/><circle cx="22.7" cy="39.3" r="1.6"/><circle cx="16.6" cy="36.6" r="1.5"/><circle cx="20.8" cy="36.5" r="1.5"/></g>
    <path d="M12 23.5l1.6 13" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="7.2" y="16" width="23.6" height="2" rx="1" fill="#A4471B"/>
  </svg>`;
}

// أيقونات CHA i ENJOY الأربعة (منسوخة بدقة من الكنبة المطبوعة بالفرع): معيّن بنجمة، نجمة رباعية، وردة سداسية، معيّن مدوّر بست بتلات
// الأسماء القديمة (diamond و rounded) تشتغل بعد.
const ICON_ALIAS = { diamond: 'gem', rounded: 'bloom' };
export const BRAND_ICONS = ['gem', 'star', 'flower', 'bloom'];
const iconD = (kind) => ICON_PATHS[kind] || ICON_PATHS[ICON_ALIAS[kind]] || ICON_PATHS.gem;
export function brandIcon(kind, color = 'currentColor', size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><path d="${iconD(kind)}" fill="${color}" fill-rule="evenodd"/></svg>`;
}
// مسار الأيقونة داخل SVG ثاني: x,y الزاوية، size العرض
export const brandIconPath = (kind, x, y, size, color, opacity = 1) =>
  `<path transform="translate(${x} ${y}) scale(${size / 100})" d="${iconD(kind)}" fill="${color}" fill-rule="evenodd"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;

// خلفية خفيفة من أيقونات البراند (data URL) للأشرطة والبطاقات
export function patternDataUrl(color = '#FFF8EE', opacity = 0.08) {
  const cells = [[6, 6, 'star'], [44, 22, 'gem'], [12, 44, 'flower'], [50, 58, 'bloom']]
    .map(([x, y, k]) => brandIconPath(k, x, y, 14, color, opacity)).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="80" viewBox="0 0 72 80">${cells}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// ===================== النسخة الثانية: الطابع الصيني =====================
// حروف صينية مرسومة كمسارات (Noto Serif SC Bold، رخصة OFL) حتى تطلع نفسها بكل جهاز
const GLYPHS = {"茶":"M535 293L535 293Q490 366 411 434Q332 502 233 556.5Q134 611 25 643L25 643L20 632Q89 596 154.5 546.5Q220 497 275 440Q330 383 368 325.5Q406 268 421 216L421 216L599 259Q597 268 586 273.5Q575 279 551 282L551 282Q585 324 634 357Q683 390 741 414Q799 438 860.5 455.5Q922 473 979 483L979 483L979 498Q954 506 935 524.5Q916 543 904.5 565.5Q893 588 889 611L889 611Q807 580 738 534.5Q669 489 617.5 429Q566 369 535 293ZM42 161L272 161L272 35L422 48Q421 58 414 65Q407 72 387 75L387 75L387 161L609 161L609 35L761 48Q760 58 753 65Q746 72 726 75L726 75L726 161L797 161L856 80L868 89Q879 98 896 112.5Q913 127 931 143Q949 159 964 174L964 174Q961 190 937 190L937 190L726 190L726 269Q726 276 697.5 285Q669 294 628 294L628 294L609 294L609 190L387 190L387 274Q387 278 373.5 284Q360 290 338.5 295Q317 300 291 300L291 300L272 300L272 190L49 190L42 161ZM448 458L596 471Q595 481 588 487Q581 493 565 495L565 495L565 588L615 588L674 513L685 521Q695 529 711.5 542.5Q728 556 746.5 571.5Q765 587 779 601L779 601Q775 617 752 617L752 617L565 617L565 837Q565 876 555 904Q545 932 514 948.5Q483 965 417 970L417 970Q416 944 411.5 924.5Q407 905 396 892L396 892Q386 880 368.5 871Q351 862 316 856L316 856L316 842L331 843Q345 844 365 845.5Q385 847 403 848Q421 849 428 849L428 849Q440 849 444 845Q448 841 448 833L448 833L448 617L216 617L208 588L448 588L448 458ZM600 683L608 675Q697 687 753.5 713Q810 739 838.5 770Q867 801 873.5 831Q880 861 869 883Q858 905 834.5 912Q811 919 780 903L780 903Q763 864 733.5 823.5Q704 783 668.5 746.5Q633 710 600 683L600 683ZM280 653L415 722Q411 730 403 734Q395 738 377 735L377 735Q347 773 303 810.5Q259 848 205 879.5Q151 911 90 933L90 933L82 921Q127 886 166 840Q205 794 234.5 745Q264 696 280 653L280 653Z","之":"M234 716L234 716Q238 716 242 716L242 716Q304 680 366 637L366 637Q440 585 506.5 526Q573 467 627 404L627 404Q669 356 699 307L699 307L90 307L81 278L703 278L776 213L885 314Q879 321 870 324Q861 327 841 329L841 329Q776 417 682 496Q588 575 472 638L472 638Q376 690 269 727L269 727Q271 729 274 731L274 731Q312 766 364 785Q416 804 492 811.5Q568 819 675 819L675 819Q755 819 824 817.5Q893 816 972 811L972 811L972 822Q932 831 909.5 865.5Q887 900 883 942L883 942L630 942Q550 942 493 933Q436 924 394.5 903Q353 882 321 849.5Q289 817 260 770L260 770Q250 753 241 754.5Q232 756 222 771L222 771Q213 787 195.5 814.5Q178 842 158.5 874Q139 906 123 936L123 936Q125 943 121 949Q117 955 112 959L112 959L22 819Q50 806 82.5 788.5Q115 771 146.5 754.5Q178 738 201 727Q224 716 234 716ZM338 38L346 32Q424 46 469.5 71.5Q515 97 535 127Q555 157 554 185Q553 213 536.5 232Q520 251 494.5 253.5Q469 256 440 235L440 235Q435 200 419 164.5Q403 129 381.5 96Q360 63 338 38L338 38Z","己":"M127 142L118 113L677 113L734 49L855 141Q849 148 837.5 154.5Q826 161 809 165L809 165L809 504Q809 508 792 515Q775 522 751.5 528Q728 534 708 534L708 534L688 534L688 443L245 443L245 782Q245 805 264 813.5Q283 822 325 822L325 822L711 822Q755 822 777 817Q799 812 814 794L814 794Q823 780 833.5 755Q844 730 856 698.5Q868 667 878 635L878 635L889 635L890 798Q929 810 943 819Q957 828 957 847L957 847Q957 875 938.5 895.5Q920 916 869.5 926.5Q819 937 723 937L723 937L331 937Q258 937 212 923.5Q166 910 144.5 875Q123 840 123 777L123 777L123 364L258 415L688 415L688 142L127 142Z","芽":"M762 308L822 231L833 239Q843 248 860 262Q877 276 895.5 291.5Q914 307 929 320L929 320Q925 336 902 336L902 336L713 336L713 541L799 541L856 463L867 472Q878 481 894 494.5Q910 508 928 524Q946 540 961 554L961 554Q957 570 933 570L933 570L713 570L713 830Q713 868 701.5 897.5Q690 927 655.5 944.5Q621 962 550 967L550 967Q548 942 542 922Q536 902 522 890L522 890Q508 877 484.5 867.5Q461 858 416 852L416 852L416 839L436 840Q456 841 484 842.5Q512 844 537 845Q562 846 571 846L571 846Q585 846 590 841Q595 836 595 827L595 827L595 617Q550 667 493 711L493 711Q404 780 291 832.5Q178 885 45 920L45 920L39 907Q139 864 226.5 805.5Q314 747 383 679L383 679Q439 625 478 570L478 570L301 570L255 623L149 550Q162 540 183 530L183 530Q187 528 192 526L192 526Q195 519 199 510L199 510Q208 484 218 456Q228 428 236 402.5Q244 377 248 361L248 361L391 401Q388 410 378 417L378 417Q368 423 350 421L350 421Q346 434 340 451L340 451Q328 483 316 515L316 515Q311 529 306 541L306 541L595 541L595 336L91 336L82 308L762 308ZM40 151L287 151L287 34L436 47Q435 57 428 64Q421 71 402 73L402 73L402 151L595 151L595 34L748 47Q747 57 739.5 64Q732 71 713 73L713 73L713 151L800 151L860 73L871 81Q882 90 898.5 104Q915 118 933 134Q951 150 966 163L966 163Q963 179 939 179L939 179L713 179L713 245Q713 251 684.5 260Q656 269 614 270L614 270L595 270L595 179L402 179L402 249Q402 256 373 265Q344 274 305 274L305 274L287 274L287 179L46 179L40 151Z","叶":"M596 400L596 47L754 63Q753 73 745.5 80.5Q738 88 717 91L717 91L717 400L811 400L873 313L885 322Q897 332 914.5 347.5Q932 363 951 380.5Q970 398 986 413L986 413Q982 429 958 429L958 429L717 429L717 924Q717 930 702 940.5Q687 951 664.5 959Q642 967 619 967L619 967L596 967L596 429L403 429L403 715Q402 718 385.5 725.5Q369 733 346 739.5Q323 746 303 746L303 746L284 746L284 642L183 642L183 750Q183 756 168.5 766Q154 776 132 783.5Q110 791 84 791L84 791L66 791L66 134L187 184L274 184L329 122L443 210Q439 217 428.5 223Q418 229 403 232L403 232L403 400L596 400ZM183 614L284 614L284 212L183 212L183 614Z","翡":"M63 506L339 506L361 480L352 480L352 386L71 386L62 357L352 357L352 266L122 266L113 238L352 238L352 153L89 153L80 125L352 125L352 31L503 44Q502 54 494 61.5Q486 69 466 72L466 72L466 451Q466 456 452 462L452 462Q439 468 420 473L420 473L499 533Q494 538 483.5 544Q473 550 458 553L458 553L458 853Q458 887 448.5 911.5Q439 936 410.5 950.5Q382 965 322 969L322 969Q321 947 317 930Q313 913 303 902L303 902Q294 892 278.5 883.5Q263 875 231 870L231 870L231 857L243 858Q255 859 273 860Q291 861 307 862Q323 863 330 863L330 863Q341 863 345 858Q349 853 349 844L349 844L349 748Q321 766 287 788L287 788Q223 830 135 883L135 883Q128 903 110 909L110 909L49 788Q79 782 132 770Q185 758 252 741L252 741Q299 730 349 717L349 717L349 534L72 534L63 506ZM507 501L781 501L831 444L943 528Q939 534 928.5 540Q918 546 902 548L902 548L902 849Q902 883 893 907.5Q884 932 854.5 947Q825 962 765 966L765 966Q764 944 760 927Q756 910 746 899Q736 888 720.5 879.5Q705 871 673 866L673 866L673 852L686 853Q698 854 715.5 855Q733 856 749 857Q765 858 773 858L773 858Q784 858 787.5 853Q791 848 791 840L791 840L791 727Q758 751 714 781L714 781Q653 822 568 875L568 875Q561 896 543 901L543 901L480 780Q508 775 560 763Q612 751 677 734L677 734Q733 720 791 705L791 705L791 530L516 530L507 501ZM774 239L827 175L843 187Q859 199 882 217Q905 235 922 252L922 252Q920 268 896 268L896 268L671 268L671 357L811 357L867 287L885 300Q902 314 926.5 332.5Q951 351 970 369L970 369Q967 385 943 385L943 385L671 385L671 455Q671 459 657 466Q643 473 621.5 478.5Q600 484 577 484L577 484L557 484L557 30L708 43Q707 53 699 60.5Q691 68 671 71L671 71L671 125L790 125L846 54L864 67Q882 81 906.5 100.5Q931 120 951 137L951 137Q947 153 924 153L924 153L671 153L671 239L774 239ZM536 578L544 571Q606 575 642 590Q678 605 691.5 625Q705 645 702 664Q699 683 684 696Q669 709 647 710Q625 711 601 694L601 694Q599 673 588.5 651.5Q578 630 564 610.5Q550 591 536 578L536 578ZM124 580L132 574Q194 578 228.5 593.5Q263 609 275.5 629Q288 649 284.5 668Q281 687 265.5 699Q250 711 228 711.5Q206 712 182 695L182 695Q181 674 171.5 652.5Q162 631 150 612Q138 593 124 580L124 580Z","翠":"M569 428L493 321Q522 316 572.5 306Q623 296 687 282L687 282Q734 272 782 262L782 262L782 125L513 125L504 96L772 96L822 41L928 122Q923 128 912.5 134Q902 140 886 143L886 143L886 412Q886 415 871 421Q856 427 836 432L836 432Q831 434 826 435L826 435Q844 448 870 466L870 466Q897 485 919 503L919 503Q915 519 891 519L891 519L663 519L750 558Q746 565 738 569Q730 573 713 572L713 572Q704 584 694 595L694 595Q738 597 768 605L768 605Q808 617 827 636.5Q846 656 848.5 676Q851 696 841 712L841 712Q839 714 838 716L838 716L858 692L877 706Q896 720 923 740Q950 760 972 779L972 779Q968 795 944 795L944 795L557 795L557 942Q557 946 542 952Q527 958 504 963Q481 968 458 968L458 968L437 968L437 795L44 795L35 766L437 766L437 712Q425 720 408 721L408 721Q387 723 363 709L363 709Q359 691 349 672Q339 653 326 637L326 637Q322 632 318 628L318 628Q311 635 303 642L303 642Q263 676 213 704Q163 732 106 751L106 751L98 738Q140 708 176 667.5Q212 627 239 582L239 582Q258 550 271 519L271 519L98 519L90 490L485 490Q472 485 460 471L460 471Q457 454 450 430L450 430Q448 424 446 419L446 419Q432 424 413 429L413 429Q392 435 374 435L374 435L357 435L357 289Q328 307 292 329L292 329Q230 366 143 414L143 414Q136 434 120 439L120 439L52 332Q82 327 135 315Q188 303 255 287L255 287Q305 275 357 262L357 262L357 126L74 126L65 97L347 97L397 41L505 123Q500 129 489 134.5Q478 140 463 143L463 143L463 384Q498 387 518 396L518 396Q546 409 554 426.5Q562 444 555 460Q548 476 532 485L532 485Q527 488 523 490L523 490L744 490L789 438L782 438L782 290Q757 306 727 324L727 324Q671 358 592 403L592 403Q586 421 569 428L569 428ZM324 519L407 559Q403 566 394.5 570Q386 574 369 572L369 572Q357 588 343 604L343 604Q378 605 401 612L401 612Q435 623 448.5 640.5Q462 658 460 675L460 675Q458 689 450 700L450 700L490 704L487 699Q520 675 546 641Q572 607 591 570L591 570Q604 544 612 519L612 519L324 519ZM514 706L587 712Q586 720 579.5 726.5Q573 733 557 736L557 736L557 766L795 766L836 718Q826 729 810 733L810 733Q790 738 765 726L765 726Q755 704 736.5 681Q718 658 697 637L697 637Q685 626 673 616L673 616Q651 637 622 656L622 656Q573 688 514 706L514 706ZM127 159L133 149Q190 143 223.5 153.5Q257 164 272.5 182.5Q288 201 288 221.5Q288 242 276.5 257Q265 272 246 276Q227 280 205 264L205 264Q196 240 177 209Q158 178 127 159L127 159ZM557 162L563 153Q620 147 653.5 156.5Q687 166 701 183.5Q715 201 715 221Q715 241 703.5 255.5Q692 270 673.5 273.5Q655 277 633 262L633 262Q623 238 604.5 209.5Q586 181 557 162L557 162Z","金":"M261 414L253 386L569 386L629 311L647 325Q665 340 690.5 360Q716 380 737 398L737 398Q733 414 710 414L710 414L550 414L550 563L729 563L793 480L805 489Q817 498 835.5 513Q854 528 874 544.5Q894 561 910 575L910 575Q906 591 883 591L883 591L550 591L550 905L760 905L830 815L843 825Q855 835 875 850.5Q895 866 917 884Q939 902 957 918L957 918Q953 934 928 934L928 934L57 934L48 905L428 905L428 591L106 591L98 563L428 563L428 414L261 414ZM539 109L539 109Q502 166 445.5 223.5Q389 281 320 334Q251 387 176 430Q101 473 27 503L27 503L21 492Q84 451 148.5 393.5Q213 336 269 272Q325 208 365 144.5Q405 81 422 26L422 26L605 74Q603 84 591.5 89Q580 94 555 96L555 96Q590 142 639.5 179Q689 216 747 245Q805 274 866 295.5Q927 317 984 333L984 333L983 349Q957 356 936.5 374.5Q916 393 902.5 417Q889 441 885 465L885 465Q811 426 743 373.5Q675 321 622.5 255Q570 189 539 109ZM196 634L206 629Q272 656 307.5 688.5Q343 721 355 753Q367 785 360.5 811Q354 837 335.5 852Q317 867 293 865Q269 863 244 838L244 838Q245 803 238 767Q231 731 220 697Q209 663 196 634L196 634ZM676 623L676 623L832 680Q828 689 818 694.5Q808 700 792 699L792 699Q752 747 704.5 793Q657 839 614 872L614 872L601 864Q613 835 625.5 794.5Q638 754 651.5 709.5Q665 665 676 623Z","皇":"M431 28L431 28L612 56Q609 70 598.5 76Q588 82 571 83L571 83Q556 95 535 111Q514 127 493 142L493 142Q482 151 472 158L472 158L689 158L744 98L857 185Q853 191 842.5 197Q832 203 817 206L817 206L817 490Q817 494 800.5 502Q784 510 761.5 516.5Q739 523 719 523L719 523L699 523L699 482L303 482L303 506Q303 512 278 526Q253 540 208 540L208 540L188 540L188 109L317 158L415 158Q418 134 423 100L423 100Q428 59 431 28ZM147 773L139 744L439 744L439 616L119 616L111 587L721 587L783 512L794 520Q805 529 823 542Q841 555 860.5 570.5Q880 586 896 600L896 600Q892 616 868 616L868 616L558 616L558 744L718 744L778 669L797 683Q815 697 841 717.5Q867 738 887 757L887 757Q883 773 860 773L860 773L558 773L558 911L788 911L850 831L862 840Q874 849 892 863L892 863L929 893Q949 909 965 923L965 923Q961 939 937 939L937 939L47 939L38 911L439 911L439 773L147 773ZM303 454L699 454L699 332L303 332L303 454ZM303 303L699 303L699 187L303 187L303 303Z","乙":"M103 141H700V169H112ZM681 141H669L727 82L847 195Q837 203 821 207.5Q805 212 779 213Q621 332 511 420.5Q401 509 333.5 572Q266 635 237 676Q208 717 213 742Q217 766 240.5 780Q264 794 306 798.5Q348 803 408 803H651Q698 803 728 802Q758 801 775.5 798Q793 795 802 791Q811 787 816 782Q837 760 856 714.5Q875 669 894 598L904 599L901 783Q939 796 951.5 805.5Q964 815 964 834Q964 866 930.5 885Q897 904 826 911.5Q755 919 640 919H420Q249 919 169 879Q89 839 79 759Q73 711 106 657Q139 603 213 533Q287 463 404 367.5Q521 272 681 141Z","已":"M139 263 291 276Q289 286 282.5 292.5Q276 299 258 302V746H139ZM705 118H694L751 54L871 146Q866 153 854.5 159.5Q843 166 826 170V498Q826 502 809 510Q792 518 768.5 525Q745 532 724 532H705ZM139 723H258V767Q258 799 284.5 811Q311 823 371 823H689Q740 823 767 817Q794 811 809 791Q819 777 831 750.5Q843 724 855 691Q867 658 877 627H887L888 796Q927 808 942 817.5Q957 827 957 844Q957 865 946 881.5Q935 898 906.5 910.5Q878 923 827 929.5Q776 936 696 936H374Q256 936 197.5 899Q139 862 139 765ZM86 118H740V146H95ZM201 422H741V450H201Z"};

// نص صيني كـ SVG (يتجاهل الحروف اللي ما عندنا مسارها)
export function zhSvg(text, { size = 20, color = 'currentColor', gap = 0.06 } = {}) {
  const chars = [...text].filter((c) => GLYPHS[c]);
  const step = 1000 * (1 + gap);
  const w = Math.max(1, chars.length * step - 1000 * gap);
  return `<svg width="${(size * w) / 1000}" height="${size}" viewBox="0 0 ${w} 1000" aria-hidden="true" style="display:inline-block;vertical-align:middle">${chars.map((c, i) => `<path transform="translate(${i * step} 0)" d="${GLYPHS[c]}" fill="${color}"/>`).join('')}</svg>`;
}
const zhPaths = (text, x, y, size, color) => [...text].filter((c) => GLYPHS[c]).map((c, i) => `<path transform="translate(${x + i * size * 1.06} ${y}) scale(${size / 1000})" d="${GLYPHS[c]}" fill="${color}"/>`).join('');

export const LACQUER = { deep: '#5E130D', red: '#7A1C14', mid: '#922A18', rust: '#A4471B', gold: '#E9B44C', goldLight: '#FFD98A', seal: '#C8261E' };

// شعار CHA i ENJOY: الأيقونات الأربعة بشبكة 2×2 (مثل المطبوع على الكنبة والأكواب)
export function logoMark(color = '#FFF8EE', size = 40) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
    ${brandIconPath('gem', 1, 1, 17.5, color)}${brandIconPath('bloom', 21.5, 1, 17.5, color)}${brandIconPath('star', 1, 21.5, 17.5, color)}${brandIconPath('flower', 21.5, 21.5, 17.5, color)}</svg>`;
}

// الشعار الكامل: العلامة + 茶乙己 + CHA i ENJOY
export function logoLockup({ color = '#FFF8EE', accent = '#E9B44C', size = 1 } = {}) {
  return `<span class="logo-lockup" style="display:inline-flex;align-items:center;gap:${8 * size}px;color:${color}">
    ${logoMark(color, 34 * size)}
    <span style="display:grid;line-height:1.05">
      <span style="display:block;height:${13 * size}px;line-height:0">${zhSvg('茶乙己', { size: 13 * size, color: accent, gap: 0.22 })}</span>
      <span style="font-family:Quicksand,'Playfair Display',sans-serif;font-weight:700;font-size:${19 * size}px;white-space:nowrap;direction:ltr;letter-spacing:.2px">CHA i ENJOY</span>
    </span></span>`;
}

// غيمة صينية (祥云) للزخرفة
export const CLOUD = 'M8 24c-4.6 0-6-6.4-1.6-7.6-.4-5.6 7-7.8 10-3.4 2.2-5.4 10.6-5.2 12 .8 4.8-1.6 8.6 3.2 5.4 6.6 3.4 1.2 2.4 5.6-1.6 5.6z M13 18.6c1.6-1.8 4.6-.8 4.2 1.4 M24.6 15.8c2-1 4.4.6 3.6 2.8';
export function cloudSvg(color = '#E9B44C', size = 48, opacity = 1) {
  return `<svg width="${size}" height="${size * 0.6}" viewBox="0 0 40 26" aria-hidden="true"><path d="${CLOUD}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// خلفية غيوم ذهبية ونقشة شباك صيني خفيفة (data URL)
export function cloudPatternDataUrl(color = '#E9B44C', opacity = 0.16) {
  const c = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="${CLOUD}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="110" viewBox="0 0 140 110"><g opacity="${opacity}">${c(6, 8, 0.9)}${c(78, 40, 1.1)}${c(20, 72, 0.7)}${c(104, 4, 0.55)}${c(96, 86, 0.6)}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// ختم صيني أحمر (印章): بحرف 茶 أو بأيقونة من أيقونات CHA i ENJOY
function sealSvg(x, y, s, rot = -10, icon = null) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <rect x="-8" y="-8" width="16" height="16" rx="2.6" fill="#C8261E" stroke="#FFE3C2" stroke-opacity=".6" stroke-width=".7"/>
    <rect x="-6.3" y="-6.3" width="12.6" height="12.6" rx="1.6" fill="none" stroke="#FFF1E0" stroke-opacity=".85" stroke-width=".7"/>
    ${icon ? brandIconPath(icon, -4.6, -4.6, 9.2, '#FFF8EE') : zhPaths('茶', -5.4, -5.6, 10.8, '#FFF8EE')}</g>`;
}

// كوب الختم: full (مختوم) | empty | next (الجاي) | gift (آخر كوب = الهدية) | ready (الهدية جاهزة)
// icon: أيقونة الختم (gem/star/flower/bloom) — كل ختم بأيقونة. fill: نقاط الكوب الجاي (0..1) تعبّيه شوية شوية
let cupUid = 0;
export function sealCupSvg(state = 'full', size = 40, { ink = '#FFF8EE', icon = null, fill = 0 } = {}) {
  const uid = `c${(cupUid += 1)}`;
  const h = Math.round(size * 46 / 38);
  const body = 'M7.5 16.5h23L27 41.2a3 3 0 0 1-3 2.6H14a3 3 0 0 1-3-2.6z';
  const lid = 'M6.5 16.5c0-4.6 5.6-7 12.5-7s12.5 2.4 12.5 7z';
  if (state === 'full') {
    return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
      <defs><linearGradient id="tea2${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6CB98"/><stop offset="1" stop-color="#D88A4B"/></linearGradient></defs>
      <path d="M23.2 1.5 21.2 15" stroke="#E9B44C" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${lid}" fill="#FFF8EE" stroke="#5E130D" stroke-width="1" stroke-linejoin="round"/>
      <path d="${body}" fill="#FFF8EE" stroke="#5E130D" stroke-width="1" stroke-linejoin="round"/>
      <path d="M9.1 21h19.8l-2.8 20a2 2 0 0 1-2 1.7h-10.2a2 2 0 0 1-2-1.7z" fill="url(#tea2${uid})"/>
      <g fill="#4A2A17"><circle cx="13.8" cy="39.4" r="1.5"/><circle cx="17.6" cy="40.2" r="1.5"/><circle cx="15.6" cy="36.7" r="1.4"/></g>
      <rect x="7.2" y="16" width="23.6" height="2" rx="1" fill="#E9B44C"/>
      ${sealSvg(25.4, 33.5, 0.92, -10, icon)}
    </svg>`;
  }
  if (state === 'ready') {
    // الكوب المجاني جاهز: كوب ذهبي مليان وبيه صندوق هدية أحمر
    return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
      <defs><linearGradient id="gold2${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7AE"/><stop offset="1" stop-color="#E0A43A"/></linearGradient>
        <radialGradient id="glow2${uid}" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#FFD98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="19" cy="28" rx="19" ry="18" fill="url(#glow2${uid})"/>
      <path d="M23.2 1.5 21.2 15" stroke="#FFF8EE" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${lid}" fill="#FFF8EE" stroke="#5E130D" stroke-width="1" stroke-linejoin="round"/>
      <path d="${body}" fill="url(#gold2${uid})" stroke="#5E130D" stroke-width="1" stroke-linejoin="round"/>
      <rect x="7.2" y="16" width="23.6" height="2" rx="1" fill="#C8261E"/>
      <path d="M12.6 29.5h12.8v9.6H12.6z" fill="#C8261E" stroke="#5E130D" stroke-width=".8"/>
      <path d="M19 29.5v9.6M12.6 32.6h12.8" stroke="#FFD98A" stroke-width="1.5"/>
      <path d="M19 29.4c-1.7-3.4-5.6-2.8-4.5-.4.7 1.3 4.5.4 4.5.4zm0 0c1.7-3.4 5.6-2.8 4.5-.4-.7 1.3-4.5.4-4.5.4z" fill="#FFD98A" stroke="#5E130D" stroke-width=".8"/>
      <path d="M31.5 6.5l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1zM5.5 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7zM34 20l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z" fill="#FFF3CF"/>
    </svg>`;
  }
  if (state === 'gift') {
    return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
      <g fill="none" stroke="#FFD98A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M23 3.5 21 14"/><path d="${lid}"/><path d="${body}"/></g>
      <path d="M12 31.5h14v8.4H12z" fill="#E9B44C" fill-opacity=".9"/><path d="M19 31.5v8.4M12 34.5h14" stroke="#7A1C14" stroke-width="1.3"/>
      <path d="M19 31.4c-1.6-3.2-5.2-2.6-4.2-.4.6 1.2 4.2.4 4.2.4zm0 0c1.6-3.2 5.2-2.6 4.2-.4-.6 1.2-4.2.4-4.2.4z" fill="#FFD98A" stroke="#7A1C14" stroke-width=".8"/>
      <path d="M31 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9zM6 4.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="#FFD98A"/>
    </svg>`;
  }
  const op = state === 'next' ? 0.95 : 0.5;
  // النقاط: شاي يرتفع داخل الكوب الجاي (من الأسفل) حسب النسبة
  const f = state === 'next' ? Math.max(0, Math.min(1, Number(fill) || 0)) : 0;
  const top = 43.8 - 26 * f;
  const liquid = f > 0 ? `<defs><clipPath id="in${uid}"><path d="M9.1 18.2h19.8l-2.8 22.8a2 2 0 0 1-2 1.7h-10.2a2 2 0 0 1-2-1.7z"/></clipPath>
      <linearGradient id="lq${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD98A"/><stop offset="1" stop-color="#E0A43A"/></linearGradient></defs>
    <g clip-path="url(#in${uid})"><rect x="6" y="${top.toFixed(2)}" width="26" height="30" fill="url(#lq${uid})" opacity=".92"/>
      <path d="M6 ${top.toFixed(2)}q3.2-1.6 6.5 0t6.5 0 6.5 0 6.5 0" fill="none" stroke="#FFF3CF" stroke-width="1"/></g>` : '';
  return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
    ${liquid}
    <g fill="none" stroke="${ink}" stroke-opacity="${op}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${state === 'next' ? '0' : '2.6 2.4'}">
      <path d="M23 3.5 21 14"/><path d="${lid}"/><path d="${body}"/></g>
    ${state === 'next' && f < 0.55 ? `<circle cx="19" cy="30" r="5.2" fill="none" stroke="#E9B44C" stroke-width="1.2" stroke-dasharray="2 2"/>${zhPaths('茶', 15.6, 26.6, 6.8, '#E9B44C')}` : ''}
    ${state === 'next' && f >= 0.55 ? `<g transform="translate(19 31.5)">${brandIconPath('star', -5, -5, 10, '#7A1C14')}</g>` : ''}
  </svg>`;
}

// إطار البوابة القمرية الذهبي (月门) حول صورة الكارت
export function moonRingSvg(size = 96) {
  // أيقونات CHA i ENJOY الأربعة على الإطار (فوك، يمين، جوه، يسار)
  const dots = [[50, 3.4, 'gem'], [96.6, 50, 'star'], [50, 96.6, 'flower'], [3.4, 50, 'bloom']]
    .map(([x, y, k]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="#7A1C14"/>${brandIconPath(k, x - 3.4, y - 3.4, 6.8, '#FFD98A')}`).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE4A3"/><stop offset=".5" stop-color="#E0A43A"/><stop offset="1" stop-color="#FFD98A"/></linearGradient></defs>
    <circle cx="50" cy="50" r="46.2" fill="none" stroke="url(#ring)" stroke-width="4.4"/>
    <circle cx="50" cy="50" r="49.2" fill="none" stroke="#FFD98A" stroke-opacity=".55" stroke-width=".9"/>
    <circle cx="50" cy="50" r="43.3" fill="none" stroke="#5E130D" stroke-opacity=".5" stroke-width="1"/>
    ${dots}</svg>`;
}
