
(function initResponsiveStudyPanels(){
 const courses=document.getElementById('studyCoursesResponsive'),tools=document.getElementById('studyToolsResponsive');
 const desktopCourses=document.getElementById('studyCoursesDesktopSlot'),mobileCourses=document.getElementById('studyMobileCourses');
 const desktopTools=document.getElementById('studyToolsDesktopSlot'),mobileTools=document.getElementById('studyMobileTools');
 if(!courses||!tools||!desktopCourses||!mobileCourses||!desktopTools||!mobileTools)return;
 const media=window.matchMedia('(max-width: 1119px)');
 const sync=()=>{if(media.matches){mobileCourses.appendChild(courses);mobileTools.appendChild(tools);tools.open=false;}else{desktopCourses.appendChild(courses);desktopTools.appendChild(tools);tools.open=true;}};
 sync();if(media.addEventListener)media.addEventListener('change',sync);else media.addListener(sync);
})();
