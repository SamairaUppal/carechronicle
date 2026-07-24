import React, { createContext, useContext, useState, useEffect } from "react";

export type Lang = "en" | "hi" | "es" | "zh";

export const LANGUAGES: { code: Lang; label: string; native: string; flag: string }[] = [
  { code: "en", label: "English",  native: "English",  flag: "🇺🇸" },
  { code: "hi", label: "Hindi",    native: "हिन्दी",    flag: "🇮🇳" },
  { code: "es", label: "Spanish",  native: "Español",  flag: "🇪🇸" },
  { code: "zh", label: "Mandarin", native: "中文",      flag: "🇨🇳" },
];

/** Appended to every AI prompt when language is not English. */
export const LANG_INSTRUCTIONS: Record<Lang, string> = {
  en: "",
  hi: "\n\nIMPORTANT: You must respond entirely in Hindi (हिन्दी) using Devanagari script. Do not use English in your response.",
  es: "\n\nIMPORTANT: You must respond entirely in Spanish (Español). Do not use English in your response.",
  zh: "\n\nIMPORTANT: You must respond entirely in Simplified Chinese (简体中文). Do not use English in your response.",
};

const T = {
  en: {
    // Layout
    nav: { chat: "Chat", reports: "Reports", timeline: "Timeline", dictionary: "Dictionary", medicines: "Medicines", dashboard: "Dashboard", settings: "Settings" },
    // note: en nav already has medicines above
    theme: { light: "Light Mode", dark: "Dark Mode" },
    language: "Language",

    // Chat
    chat: {
      title: "CareChronicle",
      subtitle: "Your knowledgeable, calm medical assistant. How can I help you understand your health today?",
      placeholder: "Ask about your symptoms, lab results, or medications...",
      disclaimer: "CareChronicle can make mistakes. Always consult your doctor for medical advice.",
      thinking: "Thinking...",
      reference: "Reference",
      documentAttached: "Document attached",
      errorNotReady: "Assistant is not ready or configured.",
      errorUpload: "Failed to upload file",
      errorFileType: "Please select a PDF, DOC, DOCX, or TXT file.",
      errorServer: "Sorry, I encountered an error while connecting to the server.",
      starters: [
        "What does my cholesterol result mean?",
        "Explain type 2 diabetes in simple terms",
        "What should I ask my doctor about before surgery?",
        "Help me understand my pathology report",
      ],
    },

    // Timeline
    timeline: {
      title: "Health Timeline",
      subtitle: "Keep track of your medical history chronologically.",
      addEntry: "Add Entry",
      cancel: "Cancel",
      saveEntry: "Save Entry",
      summarizeProgress: "Summarize Progress",
      deleteEntry: "Delete entry",
      createFirst: "Create your first entry",
      newEntry: "New Timeline Entry",
      formTitle: "Title",
      formDate: "Date",
      formCategory: "Category",
      formNotes: "Notes (Optional)",
      titlePlaceholder: "e.g. Annual Physical, Prescribed Lisinopril...",
      notesPlaceholder: "Additional details...",
      emptyTitle: "No timeline entries yet",
      emptySubtitle: "Add your past appointments, medications, and diagnoses to build a comprehensive view of your health history.",
      categories: {
        appointment: "Appointment",
        medication: "Medication",
        lab_result: "Lab Result",
        symptom: "Symptom",
        procedure: "Procedure",
        diagnosis: "Diagnosis",
        other: "Other",
      },
      summary: {
        title: "Health Progress Summary",
        analyzing: "Analyzing your health timeline...",
        errorFailed: "Failed to generate summary",
        errorGeneral: "Something went wrong",
        disclaimer: "This summary is for informational purposes only. Always consult your healthcare provider.",
      },
    },

    // Medicines
    medicines: {
      title: "Medicine Lookup",
      subtitle: "Search any medication for plain-language information on usage, dosage, side effects, and more.",
      placeholder: "Search a medicine, e.g. 'Ibuprofen' or 'Metformin'...",
      search: "Look Up",
      searching: "Looking up medicine info...",
      recentSearches: "Recent Lookups",
      noRecent: "No recent lookups. Search a medicine above.",
      errorEmpty: "Please enter a medicine name.",
      errorFailed: "Failed to look up this medicine. Please try again.",
      sections: {
        whatItIs: "What It Is",
        usedFor: "What It's Used For",
        dosage: "Dosage & Serving",
        sideEffects: "Common Side Effects",
        warnings: "Serious Warnings",
        interactions: "Drug Interactions",
        prescription: "Prescription Status",
        tips: "Tips for Taking It",
      },
      disclaimer: "This information is for educational purposes only. Always follow your doctor's or pharmacist's instructions.",
      lookUpAnother: "Look Up Another Medicine",
    },

    // Dictionary
    dictionary: {
      title: "Medical Dictionary",
      subtitle: "Complex medical jargon explained in plain, easy-to-understand language.",
      placeholder: "Look up a term, e.g. 'Hypertension' or 'Myocardial Infarction'",
      define: "Define",
      loading: "Consulting medical knowledge base...",
      recentSearches: "Recently Searched",
      noRecent: "No recent searches. Try looking up a term above.",
      simpleExplanation: "Simple Explanation",
      clinicalDefinition: "Clinical Definition",
      relatedTerms: "Related Terms",
    },

    // Reports
    reports: {
      title: "Medical Report Translator",
      subtitle: "Upload any medical report and get a plain-language explanation of what it means for your health.",
      dragDrop: "Drag & drop your report here",
      orBrowse: "or click to browse from your computer",
      exampleTypes: ["Lab results", "Pathology reports", "Discharge summaries", "Imaging reports"],
      formats: "Supported formats: PDF, DOCX, TXT, JPG, PNG up to 10MB",
      uploading: "Preparing upload...",
      analyzing: "Analyzing...",
      complete: "Analysis Complete",
      failed: "Analysis Failed",
      processing: "Processing...",
      errorAnalysis: "An error occurred while analyzing the document.",
      errorConnect: "Failed to connect to the analysis server.",
      errorFileType: "Please upload a valid document (PDF, DOC, TXT, JPG, PNG).",
      analyzeAnother: "Analyze Another Report",
      tryAgain: "Try Again",
      disclaimer: "This analysis is generated by AI for educational purposes only and should not replace professional medical advice, diagnosis, or treatment. Always consult your healthcare provider with any questions you may have.",
    },

  },

  hi: {
    nav: { chat: "चैट", reports: "रिपोर्ट", timeline: "समयरेखा", dictionary: "शब्दकोश", medicines: "दवाएं", dashboard: "डैशबोर्ड", settings: "सेटिंग्स" },
    theme: { light: "लाइट मोड", dark: "डार्क मोड" },
    language: "भाषा",

    chat: {
      title: "CareChronicle",
      subtitle: "आपका जानकार और शांत चिकित्सा सहायक। आज आपके स्वास्थ्य के बारे में क्या समझने में मदद करूँ?",
      placeholder: "अपने लक्षण, लैब परिणाम, या दवाओं के बारे में पूछें...",
      disclaimer: "CareChronicle से गलती हो सकती है। हमेशा डॉक्टर से परामर्श लें।",
      thinking: "सोच रहा हूँ...",
      reference: "संदर्भ",
      documentAttached: "दस्तावेज़ संलग्न",
      errorNotReady: "सहायक तैयार नहीं है या कॉन्फ़िगर नहीं किया गया है।",
      errorUpload: "फ़ाइल अपलोड करने में विफल",
      errorFileType: "कृपया PDF, DOC, DOCX, या TXT फ़ाइल चुनें।",
      errorServer: "क्षमा करें, सर्वर से कनेक्ट करने में त्रुटि हुई।",
      starters: [
        "मेरे कोलेस्ट्रॉल परिणाम का क्या अर्थ है?",
        "टाइप 2 मधुमेह को सरल भाषा में समझाएं",
        "सर्जरी से पहले डॉक्टर से क्या पूछना चाहिए?",
        "मेरी पैथोलॉजी रिपोर्ट समझने में मदद करें",
      ],
    },

    timeline: {
      title: "स्वास्थ्य समयरेखा",
      subtitle: "अपने चिकित्सा इतिहास को कालानुक्रमिक रूप से ट्रैक करें।",
      addEntry: "प्रविष्टि जोड़ें",
      cancel: "रद्द करें",
      saveEntry: "प्रविष्टि सहेजें",
      summarizeProgress: "प्रगति सारांश",
      deleteEntry: "प्रविष्टि हटाएं",
      createFirst: "पहली प्रविष्टि बनाएं",
      newEntry: "नई समयरेखा प्रविष्टि",
      formTitle: "शीर्षक",
      formDate: "तारीख",
      formCategory: "श्रेणी",
      formNotes: "नोट्स (वैकल्पिक)",
      titlePlaceholder: "जैसे: वार्षिक शारीरिक जांच, लिसिनोप्रिल निर्धारित...",
      notesPlaceholder: "अतिरिक्त विवरण...",
      emptyTitle: "अभी कोई समयरेखा प्रविष्टि नहीं",
      emptySubtitle: "अपने स्वास्थ्य इतिहास का व्यापक दृश्य बनाने के लिए अपनी नियुक्तियां, दवाएं और निदान जोड़ें।",
      categories: {
        appointment: "नियुक्ति",
        medication: "दवा",
        lab_result: "लैब परिणाम",
        symptom: "लक्षण",
        procedure: "प्रक्रिया",
        diagnosis: "निदान",
        other: "अन्य",
      },
      summary: {
        title: "स्वास्थ्य प्रगति सारांश",
        analyzing: "आपकी स्वास्थ्य समयरेखा का विश्लेषण हो रहा है...",
        errorFailed: "सारांश बनाने में विफल",
        errorGeneral: "कुछ गलत हो गया",
        disclaimer: "यह सारांश केवल सूचनात्मक उद्देश्यों के लिए है। हमेशा अपने स्वास्थ्य सेवा प्रदाता से परामर्श लें।",
      },
    },

    medicines: {
      title: "दवा खोज",
      subtitle: "किसी भी दवा की जानकारी सरल भाषा में प्राप्त करें — उपयोग, खुराक, दुष्प्रभाव और अधिक।",
      placeholder: "दवा खोजें, जैसे 'Ibuprofen' या 'Metformin'...",
      search: "खोजें",
      searching: "दवा की जानकारी ढूंढी जा रही है...",
      recentSearches: "हाल की खोजें",
      noRecent: "कोई हाल की खोज नहीं। ऊपर कोई दवा खोजें।",
      errorEmpty: "कृपया दवा का नाम दर्ज करें।",
      errorFailed: "इस दवा की जानकारी प्राप्त करने में विफल। कृपया पुनः प्रयास करें।",
      sections: {
        whatItIs: "यह क्या है",
        usedFor: "इसका उपयोग किसके लिए होता है",
        dosage: "खुराक और मात्रा",
        sideEffects: "सामान्य दुष्प्रभाव",
        warnings: "गंभीर चेतावनियाँ",
        interactions: "दवा परस्पर क्रिया",
        prescription: "प्रिस्क्रिप्शन स्थिति",
        tips: "इसे लेने के सुझाव",
      },
      disclaimer: "यह जानकारी केवल शैक्षिक उद्देश्यों के लिए है। हमेशा अपने डॉक्टर या फार्मासिस्ट के निर्देशों का पालन करें।",
      lookUpAnother: "दूसरी दवा खोजें",
    },

    dictionary: {
      title: "चिकित्सा शब्दकोश",
      subtitle: "जटिल चिकित्सा शब्दों को सरल भाषा में समझाया गया।",
      placeholder: "कोई शब्द खोजें, जैसे 'उच्च रक्तचाप' या 'मायोकार्डियल इन्फार्क्शन'",
      define: "परिभाषित करें",
      loading: "चिकित्सा ज्ञान आधार से परामर्श हो रहा है...",
      recentSearches: "हाल की खोजें",
      noRecent: "कोई हाल की खोज नहीं। ऊपर कोई शब्द देखें।",
      simpleExplanation: "सरल व्याख्या",
      clinicalDefinition: "चिकित्सीय परिभाषा",
      relatedTerms: "संबंधित शब्द",
    },

    reports: {
      title: "चिकित्सा रिपोर्ट अनुवादक",
      subtitle: "कोई भी चिकित्सा रिपोर्ट अपलोड करें और जानें कि इसका आपके स्वास्थ्य के लिए क्या अर्थ है।",
      dragDrop: "अपनी रिपोर्ट यहाँ खींचें और छोड़ें",
      orBrowse: "या अपने कंप्यूटर से ब्राउज़ करें",
      exampleTypes: ["लैब परिणाम", "पैथोलॉजी रिपोर्ट", "डिस्चार्ज सारांश", "इमेजिंग रिपोर्ट"],
      formats: "समर्थित प्रारूप: PDF, DOCX, TXT, JPG, PNG अधिकतम 10MB",
      uploading: "अपलोड की तैयारी हो रही है...",
      analyzing: "विश्लेषण हो रहा है...",
      complete: "विश्लेषण पूर्ण",
      failed: "विश्लेषण विफल",
      processing: "प्रसंस्करण हो रहा है...",
      errorAnalysis: "दस्तावेज़ का विश्लेषण करने में त्रुटि हुई।",
      errorConnect: "विश्लेषण सर्वर से कनेक्ट करने में विफल।",
      errorFileType: "कृपया एक वैध दस्तावेज़ (PDF, DOC, TXT, JPG, PNG) अपलोड करें।",
      analyzeAnother: "एक और रिपोर्ट विश्लेषण करें",
      tryAgain: "फिर कोशिश करें",
      disclaimer: "यह विश्लेषण केवल शैक्षिक उद्देश्यों के लिए AI द्वारा तैयार किया गया है। यह पेशेवर चिकित्सा सलाह का विकल्प नहीं है। हमेशा अपने स्वास्थ्य सेवा प्रदाता से परामर्श लें।",
    },
  },

  es: {
    nav: { chat: "Chat", reports: "Informes", timeline: "Cronología", dictionary: "Diccionario", medicines: "Medicamentos", dashboard: "Panel", settings: "Ajustes" },
    theme: { light: "Modo Claro", dark: "Modo Oscuro" },
    language: "Idioma",

    chat: {
      title: "CareChronicle",
      subtitle: "Tu asistente médico tranquilo y experto. ¿Cómo puedo ayudarte a entender tu salud hoy?",
      placeholder: "Pregunta sobre tus síntomas, resultados de laboratorio o medicamentos...",
      disclaimer: "CareChronicle puede cometer errores. Consulta siempre a tu médico.",
      thinking: "Pensando...",
      reference: "Referencia",
      documentAttached: "Documento adjunto",
      errorNotReady: "El asistente no está listo o configurado.",
      errorUpload: "Error al subir el archivo",
      errorFileType: "Selecciona un archivo PDF, DOC, DOCX o TXT.",
      errorServer: "Lo sentimos, hubo un error al conectar con el servidor.",
      starters: [
        "¿Qué significa mi resultado de colesterol?",
        "Explica la diabetes tipo 2 en términos simples",
        "¿Qué debo preguntarle al médico antes de una cirugía?",
        "Ayúdame a entender mi informe de patología",
      ],
    },

    timeline: {
      title: "Cronología de Salud",
      subtitle: "Lleva un registro cronológico de tu historial médico.",
      addEntry: "Añadir entrada",
      cancel: "Cancelar",
      saveEntry: "Guardar entrada",
      summarizeProgress: "Resumir progreso",
      deleteEntry: "Eliminar entrada",
      createFirst: "Crea tu primera entrada",
      newEntry: "Nueva entrada de cronología",
      formTitle: "Título",
      formDate: "Fecha",
      formCategory: "Categoría",
      formNotes: "Notas (opcional)",
      titlePlaceholder: "Ej: Chequeo anual, Prescrito Lisinopril...",
      notesPlaceholder: "Detalles adicionales...",
      emptyTitle: "Aún no hay entradas en la cronología",
      emptySubtitle: "Añade tus citas, medicamentos y diagnósticos para crear una vista completa de tu historial de salud.",
      categories: {
        appointment: "Cita",
        medication: "Medicamento",
        lab_result: "Resultado de laboratorio",
        symptom: "Síntoma",
        procedure: "Procedimiento",
        diagnosis: "Diagnóstico",
        other: "Otro",
      },
      summary: {
        title: "Resumen de progreso de salud",
        analyzing: "Analizando tu cronología de salud...",
        errorFailed: "No se pudo generar el resumen",
        errorGeneral: "Algo salió mal",
        disclaimer: "Este resumen es solo informativo. Consulta siempre a tu proveedor de salud.",
      },
    },

    medicines: {
      title: "Consulta de Medicamentos",
      subtitle: "Busca cualquier medicamento para obtener información en lenguaje sencillo sobre uso, dosis, efectos secundarios y más.",
      placeholder: "Busca un medicamento, p. ej. 'Ibuprofeno' o 'Metformina'...",
      search: "Buscar",
      searching: "Buscando información del medicamento...",
      recentSearches: "Búsquedas recientes",
      noRecent: "Sin búsquedas recientes. Busca un medicamento arriba.",
      errorEmpty: "Por favor ingresa el nombre del medicamento.",
      errorFailed: "No se pudo encontrar este medicamento. Inténtalo de nuevo.",
      sections: {
        whatItIs: "Qué es",
        usedFor: "Para qué se usa",
        dosage: "Dosis y presentación",
        sideEffects: "Efectos secundarios comunes",
        warnings: "Advertencias graves",
        interactions: "Interacciones medicamentosas",
        prescription: "Estado de prescripción",
        tips: "Consejos para tomarlo",
      },
      disclaimer: "Esta información es solo educativa. Sigue siempre las instrucciones de tu médico o farmacéutico.",
      lookUpAnother: "Buscar otro medicamento",
    },

    dictionary: {
      title: "Diccionario Médico",
      subtitle: "Jerga médica compleja explicada en lenguaje sencillo y fácil de entender.",
      placeholder: "Busca un término, p. ej. 'Hipertensión' o 'Infarto de miocardio'",
      define: "Definir",
      loading: "Consultando la base de conocimientos médicos...",
      recentSearches: "Búsquedas recientes",
      noRecent: "Sin búsquedas recientes. Prueba a buscar un término arriba.",
      simpleExplanation: "Explicación simple",
      clinicalDefinition: "Definición clínica",
      relatedTerms: "Términos relacionados",
    },

    reports: {
      title: "Traductor de Informes Médicos",
      subtitle: "Sube cualquier informe médico y obtén una explicación en lenguaje sencillo de lo que significa para tu salud.",
      dragDrop: "Arrastra y suelta tu informe aquí",
      orBrowse: "o haz clic para buscar en tu ordenador",
      exampleTypes: ["Resultados de laboratorio", "Informes de patología", "Resúmenes de alta", "Informes de imagen"],
      formats: "Formatos admitidos: PDF, DOCX, TXT, JPG, PNG hasta 10MB",
      uploading: "Preparando carga...",
      analyzing: "Analizando...",
      complete: "Análisis completo",
      failed: "Análisis fallido",
      processing: "Procesando...",
      errorAnalysis: "Ocurrió un error al analizar el documento.",
      errorConnect: "No se pudo conectar al servidor de análisis.",
      errorFileType: "Sube un documento válido (PDF, DOC, TXT, JPG, PNG).",
      analyzeAnother: "Analizar otro informe",
      tryAgain: "Intentar de nuevo",
      disclaimer: "Este análisis es generado por IA solo con fines educativos y no reemplaza el consejo médico profesional. Consulta siempre a tu proveedor de salud.",
    },
  },

  zh: {
    nav: { chat: "聊天", reports: "报告", timeline: "时间线", dictionary: "词典", medicines: "药物查询", dashboard: "仪表板", settings: "设置" },
    theme: { light: "浅色模式", dark: "深色模式" },
    language: "语言",

    chat: {
      title: "CareChronicle",
      subtitle: "您的专业健康助手。今天我能帮您了解哪些健康信息？",
      placeholder: "询问您的症状、化验结果或药物...",
      disclaimer: "CareChronicle 可能出错。请务必咨询医生。",
      thinking: "思考中...",
      reference: "参考",
      documentAttached: "已附加文件",
      errorNotReady: "助手尚未准备好或未配置。",
      errorUpload: "文件上传失败",
      errorFileType: "请选择 PDF、DOC、DOCX 或 TXT 文件。",
      errorServer: "抱歉，连接服务器时出现错误。",
      starters: [
        "我的胆固醇结果意味着什么？",
        "用简单的语言解释2型糖尿病",
        "手术前我应该问医生什么？",
        "帮我理解我的病理报告",
      ],
    },

    timeline: {
      title: "健康时间线",
      subtitle: "按时间顺序记录您的医疗历史。",
      addEntry: "添加记录",
      cancel: "取消",
      saveEntry: "保存记录",
      summarizeProgress: "总结进展",
      deleteEntry: "删除记录",
      createFirst: "创建第一条记录",
      newEntry: "新时间线记录",
      formTitle: "标题",
      formDate: "日期",
      formCategory: "类别",
      formNotes: "备注（可选）",
      titlePlaceholder: "例如：年度体检、开具赖诺普利...",
      notesPlaceholder: "其他详细信息...",
      emptyTitle: "暂无时间线记录",
      emptySubtitle: "添加您的就诊记录、药物和诊断，以全面了解您的健康历史。",
      categories: {
        appointment: "就诊",
        medication: "药物",
        lab_result: "化验结果",
        symptom: "症状",
        procedure: "手术/操作",
        diagnosis: "诊断",
        other: "其他",
      },
      summary: {
        title: "健康进展摘要",
        analyzing: "正在分析您的健康时间线...",
        errorFailed: "生成摘要失败",
        errorGeneral: "出现了问题",
        disclaimer: "此摘要仅供参考。请务必咨询您的医疗保健提供者。",
      },
    },

    medicines: {
      title: "药物查询",
      subtitle: "搜索任何药物，获取通俗易懂的用途、剂量、副作用等信息。",
      placeholder: "搜索药物，例如「布洛芬」或「二甲双胍」...",
      search: "查询",
      searching: "正在查找药物信息...",
      recentSearches: "最近查询",
      noRecent: "没有最近的查询记录。请在上方搜索药物。",
      errorEmpty: "请输入药物名称。",
      errorFailed: "查找此药物失败，请重试。",
      sections: {
        whatItIs: "这是什么药",
        usedFor: "适应症",
        dosage: "剂量与服用方法",
        sideEffects: "常见副作用",
        warnings: "严重警告",
        interactions: "药物相互作用",
        prescription: "处方状态",
        tips: "服药建议",
      },
      disclaimer: "此信息仅供教育参考。请务必遵循医生或药剂师的具体指导。",
      lookUpAnother: "查询另一种药物",
    },

    dictionary: {
      title: "医学词典",
      subtitle: "用简单易懂的语言解释复杂的医学术语。",
      placeholder: '查找术语，例如「高血压」或「心肌梗死」',
      define: "查询",
      loading: "正在查阅医学知识库...",
      recentSearches: "最近搜索",
      noRecent: "没有最近的搜索记录。请在上方查找术语。",
      simpleExplanation: "简单解释",
      clinicalDefinition: "临床定义",
      relatedTerms: "相关术语",
    },

    reports: {
      title: "医疗报告翻译器",
      subtitle: "上传任何医疗报告，获取通俗易懂的健康说明。",
      dragDrop: "将报告拖放到此处",
      orBrowse: "或点击从电脑中选择",
      exampleTypes: ["化验结果", "病理报告", "出院小结", "影像报告"],
      formats: "支持格式：PDF、DOCX、TXT、JPG、PNG，最大 10MB",
      uploading: "正在准备上传...",
      analyzing: "正在分析...",
      complete: "分析完成",
      failed: "分析失败",
      processing: "处理中...",
      errorAnalysis: "分析文件时出现错误。",
      errorConnect: "无法连接到分析服务器。",
      errorFileType: "请上传有效文件（PDF、DOC、TXT、JPG、PNG）。",
      analyzeAnother: "分析另一份报告",
      tryAgain: "重试",
      disclaimer: "此分析由 AI 生成，仅供教育目的，不能替代专业医疗建议、诊断或治疗。如有疑问，请务必咨询您的医疗保健提供者。",
    },
  },
} as const;

export type Translations = typeof T.en;
export type LangMap = typeof T;

interface I18nContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = localStorage.getItem("carechronicle-lang") ?? localStorage.getItem("healthguide-lang");
    return (stored as Lang) || "en";
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("carechronicle-lang", l);
  };

  const t = T[lang] as Translations;

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
