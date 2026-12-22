export const points=[
 ['Rig','هوية الحفارة','Rig identity',0],['Rig Status Change','حالة الحفارة','Rig status log',0],['Daily Report','دفتر الوردية','Shift log',0],['Daily Report Activity','الوقت والأنشطة','Time and activity',0],['Daily Report Crew','طاقم الوردية','Shift crew',0],['IADC Code','رموز التشغيل','IADC operation codes',0],
 ['Maintenance Rule','خطة الصيانة','Service plan',1],['Repair Log','سجل الإصلاح','Repair log',1],['Rig Maintenance Order','أمر الصيانة','Work order',1],['Rig Maintenance Reversal','عكس الصيانة','Reverse order',1],['Spare Part','قطع الغيار','Spare parts',1],['WITSML Curve Map','خريطة القياسات','WITSML map',1],
 ['Crew Member','طاقم التشغيل','Rig crew',2],['Crew Certificate','شهادات الطاقم','Certificates',2],['Controlled Document','خزانة الوثائق','Documents',2],['HSE Incident','السلامة والحوادث','Safety & incidents',2],['Rig Hours Entry','ساعات الأفراد','Crew hours',2],
 ['Automation Report','تقارير النظام','System reports',3],['Copilot Proposal','مقترحات العمل','Work proposals',3],['Code Class','تصنيف النشاط','Activity classes',3],['Rate Tier','شرائح الأجر','Rate tiers',3]
];
// Image-space coordinates: each row pins the dot to a pictured feature and
// puts the name nearby. Each generated image has its own geometry.
export const sceneVariants={
 wide:{size:[1280,714],anchors:[
 [645,90,549,85],[646,233,751,223],[565,412,490,360],[642,411,641,294],[605,454,507,469],[691,446,762,341],
 [770,471,857,385],[825,491,925,427],[886,476,970,327],[915,520,962,550],[876,575,822,634],[968,493,1040,493],
 [1064,519,1125,411],[1129,526,1162,466],[1169,555,1155,646],[1226,573,1173,691],[1091,562,1084,603],
 [107,528,101,460],[153,515,238,394],[187,522,266,570],[214,501,144,619],
 ]},
 portrait:{size:[714,1280],anchors:[
 [369,144,222,149],[365,352,511,356],[289,649,177,554],[369,628,458,525],[331,686,312,765],[410,658,480,583],
 [79,679,101,625],[145,716,223,713],[51,730,90,761],[49,793,103,909],[132,814,238,956],[186,793,216,842],
 [563,715,498,697],[622,727,603,639],[665,751,597,805],[575,761,451,856],[627,778,601,909],
 [534,1013,421,1025],[594,996,589,959],[639,1033,494,1123],[685,1012,592,1184],
 ]},
};

export const pointIds = Object.freeze(points.map((_, i) => `p${String(i + 1).padStart(2, '0')}`));
