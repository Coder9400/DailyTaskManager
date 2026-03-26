// --- CONFIGURATION ---
const GOOGLE_SHEET_URL = 'https://script.google.com/u/5/home/projects/1rgceXSqO0kDnVPUnensw2mnyPcgiYNC1FnDpEQFc6_uu5-0oU87tuAu7/edit'; // PASTE YOUR URL HERE

document.addEventListener('DOMContentLoaded', () => {

    // --- Smooth Scrolling with Lenis ---
    const lenis = new Lenis({
        duration: 2.0,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smooth: true,
        wheelMultiplier: 1.1,
        touchMultiplier: 2,
    });

    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // --- Sticky Navbar ---
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // --- Mobile Menu Toggle ---
    const menuBtn = document.querySelector('.menu-toggle');
    const closeBtn = document.querySelector('.close-menu');
    const mobileMenu = document.querySelector('.mobile-menu-overlay');
    const mobileLinks = document.querySelectorAll('.mobile-link');

    menuBtn.addEventListener('click', () => {
        mobileMenu.classList.add('active');
        document.body.style.overflow = 'hidden'; // Prevent scrolling
    });

    const closeMobileMenu = () => {
        mobileMenu.classList.remove('active');
        document.body.style.overflow = '';
    };

    closeBtn.addEventListener('click', closeMobileMenu);
    mobileLinks.forEach(link => {
        link.addEventListener('click', closeMobileMenu);
    });

    // --- Smooth Scrolling for anchor links ---
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            e.preventDefault();
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                // Offset for fixed navbar with Lenis
                lenis.scrollTo(targetElement, { offset: -80 });
            }
        });
    });

    // --- Scroll Reveal Animation ---
    const revealElements = document.querySelectorAll('.scroll-reveal');

    const checkReveal = () => {
        const triggerBottom = window.innerHeight * 0.85;

        revealElements.forEach(el => {
            const elementTop = el.getBoundingClientRect().top;
            if (elementTop < triggerBottom) {
                el.classList.add('active');
            }
        });
    };

    // Initial check and scroll event
    checkReveal();
    window.addEventListener('scroll', checkReveal);

    // --- Dynamic Current Year in Footer ---
    const yearSpan = document.getElementById('year');
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // --- Google Sheets Waitlist Integration ---
    // User needs to replace this with their actual Apps Script Web App URL
    const scriptURL = 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE';

    // 1. Fetch Live Waitlist (GET)
    const waitlistContainer = document.getElementById('waitlist-container');

    async function fetchWaitlist() {
        if (!waitlistContainer || scriptURL === 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE') return;

        try {
            const response = await fetch(scriptURL);
            const data = await response.json();

            waitlistContainer.innerHTML = ''; // clear loading text

            if (data.length === 0) {
                waitlistContainer.innerHTML = '<li class="waitlist-empty">No one is currently waiting. Walk right in!</li>';
                return;
            }

            let html = '';
            data.forEach((entry, index) => {
                html += `
                    <li>
                        <span><span style="color:var(--c-primary); margin-right:8px;">#${index + 1}</span> ${entry.name}</span>
                        <span class="badge text-xs"><i class="fas fa-user-friends"></i> ${entry.partySize}</span>
                    </li>
                `;
            });
            waitlistContainer.innerHTML = html;

        } catch (error) {
            console.error('Error fetching waitlist:', error);
            waitlistContainer.innerHTML = '<li class="waitlist-empty">Unable to load live waitlist at the moment.</li>';
        }
    }

    // Fetch immediately on load, then poll every 30 seconds
    fetchWaitlist();
    setInterval(fetchWaitlist, 30000);

    // --- Advanced Reservation System (ReservationManager) ---
    class ReservationManager {
        constructor() {
            this.storageKey = 'rotlo_reservations';
            this.settingsKey = 'rotlo_settings';
            this.init();
        }

        init() {
            if (!localStorage.getItem(this.storageKey)) {
                localStorage.setItem(this.storageKey, JSON.stringify([]));
            }
            if (!localStorage.getItem(this.settingsKey)) {
                localStorage.setItem(this.settingsKey, JSON.stringify({
                    isClosed: false,
                    maxPerSlot: 10
                }));
            }
        }

        getReservations() {
            return JSON.parse(localStorage.getItem(this.storageKey));
        }

        getSettings() {
            return JSON.parse(localStorage.getItem(this.settingsKey));
        }

        async saveReservation(data) {
            const reservations = this.getReservations();
            const bookingId = data.id || ('ROTLO-' + Math.random().toString(36).substr(2, 6).toUpperCase());
            const newEntry = {
                ...data,
                id: bookingId,
                status: 'confirmed',
                timestamp: new Date().toISOString()
            };

            // Save locally first
            reservations.push(newEntry);
            localStorage.setItem(this.storageKey, JSON.stringify(reservations));

            // Sync with Google Sheets if URL is present
            if (GOOGLE_SHEET_URL !== 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE') {
                console.log('Attempting to sync with Google Sheets...', newEntry);
                try {
                    const response = await fetch(GOOGLE_SHEET_URL, {
                        method: 'POST',
                        mode: 'no-cors',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ...newEntry, action: 'add' })
                    });
                    console.log('Sync request sent (no-cors mode).');
                } catch (e) { console.error('Sync Error:', e); }
            } else {
                console.warn('Google Sheet URL not configured. Sync skipped.');
            }

            return newEntry;
        }

        isSlotAvailable(date, time) {
            const settings = this.getSettings();
            if (settings.isClosed) return false;

            const reservations = this.getReservations();
            const count = reservations.filter(r => r.date === date && r.time === time && r.status !== 'cancelled').length;
            return count < settings.maxPerSlot;
        }
    }

    const resManager = new ReservationManager();

    // --- Enhanced Reservation Form Handling ---
    const reservationForm = document.getElementById('reservationForm');
    const formMsg = document.getElementById('formMsg');

    if (reservationForm) {
        reservationForm.addEventListener('submit', function (e) {
            e.preventDefault();

            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;

            // Check if online bookings are paused
            const settings = resManager.getSettings();
            if (settings.isClosed) {
                formMsg.textContent = "We are currently not accepting online reservations. Please check back later.";
                formMsg.className = "form-message error mt-2";
                formMsg.style.display = "block";
                return;
            }

            const formData = {
                id: 'ROTLO-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
                name: document.getElementById('resName').value,
                phone: document.getElementById('resPhone').value,
                date: document.getElementById('resDate').value,
                time: document.getElementById('resTime').value,
                thali: document.getElementById('resThali').value,
                guests: document.getElementById('resGuests').value,
                occasion: document.getElementById('resOccasion').value,
                status: 'confirmed',
                timestamp: new Date().toLocaleString()
            };

            // Enhanced Validation
            if (!formData.date || !formData.time || !formData.thali || formData.thali === "Choose Thali" || formData.time === "Select Time") {
                formMsg.textContent = "Please fill in all required fields (Date, Time, and Thali Type).";
                formMsg.className = "form-message error mt-2";
                formMsg.style.display = "block";
                return;
            }
            if (!resManager.isSlotAvailable(formData.date, formData.time)) {
                formMsg.textContent = "Sorry, this time slot is fully booked. Please try another time.";
                formMsg.className = "form-message error mt-2";
                formMsg.style.display = "block";
                return;
            }

            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
            submitBtn.disabled = true;

            // Simulate server delay
            setTimeout(async () => {
                const booking = await resManager.saveReservation(formData);

                // Show success UI
                formMsg.innerHTML = `
                    <div class="success-booking">
                        <i class="fas fa-check-circle" style="font-size: 2rem; color: #28a745; margin-bottom: 1rem; display: block;"></i>
                        <strong style="font-size: 1.2rem;">Booking Confirmed!</strong><br>
                        ID: <span style="color: var(--c-primary);">${booking.id}</span><br>
                        <small>Please show this at the entrance.</small>
                    </div>
                `;
                formMsg.className = "form-message success mt-2";
                formMsg.style.display = "block";

                this.reset();
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;

                // Sync with any legacy integrations (Google Sheets) if scriptURL is set
                if (typeof scriptURL !== 'undefined' && scriptURL !== 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE') {
                    fetch(scriptURL, {
                        method: 'POST',
                        mode: 'no-cors',
                        body: JSON.stringify(formData)
                    }).catch(err => console.error("Legacy sync error:", err));
                }
            }, 1200);
        });
    }

    // --- Delivery Buttons Interactivity ---
    const swiggyBtn = document.getElementById('swiggyBtn');
    const zomatoBtn = document.getElementById('zomatoBtn');

    const handleDeliveryClick = (platform) => {
        alert(`Redirecting to ${platform} for online delivery...`);
    };

    if (swiggyBtn) swiggyBtn.addEventListener('click', () => handleDeliveryClick('Swiggy'));
    if (zomatoBtn) zomatoBtn.addEventListener('click', () => handleDeliveryClick('Zomato'));

    // --- Multi-language Support (i18n) ---
    const translations = {
        en: {
            nav_our_story: "Our Story",
            nav_the_thali: "The Thali",
            nav_gallery: "Gallery",
            nav_location: "Location",
            btn_reserve_table: "Reserve Table",
            hero_rating: "4.6 (4000+ Diners)",
            hero_location: "Vastrapur, Ahmedabad",
            hero_waitlist: "Available for Walk-ins",
            hero_title: 'Authentic Gujarati Thali Experience in <span class="text-accent">Ahmedabad</span>',
            hero_subtitle: "Enjoy a traditional unlimited Gujarati feast served with warmth, hospitality, and authentic flavors.",
            btn_book: "Book a Table",
            btn_menu: "Explore Menu",
            menu_sabji: "Main Course (Sabji)",
            item_paneer: "Paneer Tawa Masala",
            item_turiya: "Turiya Muthiya",
            item_bataka: "Bataka Chalwala",
            item_kathol: "Mix Kathol",
            menu_farsan: "Farsan (Starters)",
            item_kachori: "Green Peas Kachori",
            item_chaat: "Mix Chaat",
            item_papad: "Crispy Papad",
            item_salad: "Green Salad & Chutneys",
            menu_breads: "Indian Breads",
            item_rotlo: "Special Bajri Rotlo",
            item_roti: "Phulka Roti",
            item_puri: "Hot Puri (Poori)"
        },
        gu: {
            nav_our_story: "અમારી વાર્તા (Story)",
            nav_the_thali: "થાળી (Thali)",
            nav_gallery: "ગેલેરી (Gallery)",
            nav_location: "સ્થળ (Location)",
            btn_reserve_table: "ટેબલ બુક કરો",
            hero_rating: "4.6 (4000+ ગ્રાહકો)",
            hero_location: "વસ્ત્રાપુર, અમદાવાદ",
            hero_waitlist: "વોક-ઇન માટે ઉપલબ્ધ",
            hero_title: '<span class="text-accent">અમદાવાદમાં</span> અસલી ગુજરાતી થાળીનો અનુભવ',
            hero_subtitle: "ઉષ્માપૂર્વક પીરસાયેલી પરંપરાગત અનલિમિટેડ ગુજરાતી થાળી અને અસલી સ્વાદનો આનંદ માણો.",
            btn_book: "ટેબલ બુક કરો",
            btn_menu: "મેનુ જુઓ",
            menu_sabji: "મુખ્ય વાનગી (શાક)",
            item_paneer: "પનીર તવા મસાલા",
            item_turiya: "તુરીયા મુઠીયા",
            item_bataka: "બટાકા ચાલવાલા",
            item_kathol: "મિક્સ કઠોળ",
            menu_farsan: "ફરસાણ",
            item_kachori: "લીલા વટાણાની કચોરી",
            item_chaat: "મિક્સ ચાટ",
            item_papad: "શેકેલા પાપડ",
            item_salad: "ગ્રીન સલાડ અને ચટણી",
            menu_breads: "રોટલી અને રોટલો",
            item_rotlo: "સ્પેશિયલ બાજરીનો રોટલો",
            item_roti: "ફુલકા રોટલી",
            item_puri: "ગરમાગરમ પુરી"
        },
        hi: {
            nav_our_story: "हमारी कहानी",
            nav_the_thali: "थाली (Thali)",
            nav_gallery: "गैलरी (Gallery)",
            nav_location: "स्थान (Location)",
            btn_reserve_table: "टेबल बुक करें",
            hero_rating: "4.6 (4000+ ग्राहक)",
            hero_location: "वस्त्रापुर, अहमदाबाद",
            hero_waitlist: "वॉक-इन के लिए उपलब्ध",
            hero_title: '<span class="text-accent">अहमदाबाद</span> में असली गुजराती थाली का अनुभव',
            hero_subtitle: "स्नेह और प्रामाणिक स्वाद के साथ परोसी गई पारंपरिक असीमित गुजराती दावत का आनंद लें।",
            btn_book: "टेबल बुक करें",
            btn_menu: "मेनू देखें",
            menu_sabji: "मुख्य कोर्स (सब्जी)",
            item_paneer: "पनीर तवा मसाला",
            item_turiya: "तुरिया मुठिया",
            item_bataka: "बटाका चालवाला",
            item_kathol: "मिक्स कठोल",
            menu_farsan: "फरसाण (Starters)",
            item_kachori: "हरी मटर की कचौरी",
            item_chaat: "मिक्स चाट",
            item_papad: "कड़क पापड़",
            item_salad: "ग्रीन सलाद और चटनी",
            menu_breads: "रोटी और रोटला",
            item_rotlo: "स्पेशल बाजरी रोटला",
            item_roti: "फुल्का रोटी",
            item_puri: "गरमागरम पूरी"
        }
    };

    const currentLangDisplay = document.getElementById('currentLang');
    const langOptions = document.querySelectorAll('.dropdown-menu li');
    const translatableElements = document.querySelectorAll('[data-i18n]');

    if (langOptions.length > 0) {
        langOptions.forEach(option => {
            option.addEventListener('click', function () {
                const lang = this.getAttribute('data-lang');
                currentLangDisplay.textContent = lang.toUpperCase();

                // Translate elements
                translatableElements.forEach(el => {
                    const key = el.getAttribute('data-i18n');
                    if (translations[lang] && translations[lang][key]) {
                        el.innerHTML = translations[lang][key]; // innerHTML used to support span tags in heroin titles
                    }
                });
            });
        });
    }

    // --- Manual Theme Toggling (Light/Dark Mode) ---
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) {
        // Check for saved user preference
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-mode');
            themeBtn.innerHTML = '<i class="fas fa-sun"></i>';
        }

        themeBtn.addEventListener('click', () => {
            document.body.classList.toggle('dark-mode');

            if (document.body.classList.contains('dark-mode')) {
                themeBtn.innerHTML = '<i class="fas fa-sun"></i>';
                localStorage.setItem('theme', 'dark');
            } else {
                themeBtn.innerHTML = '<i class="fas fa-moon"></i>';
                localStorage.setItem('theme', 'light');
            }
        });
    }

    // --- Waitlist Real-Time Simulation ---
    const waitlistStatus = document.getElementById('waitlistStatus');
    if (waitlistStatus) {
        // Just simulating a dynamic status update after 15 seconds to stand out
        setTimeout(() => {
            waitlistStatus.innerHTML = '<i class="fas fa-circle text-warning" style="color: #ffc107;"></i> Wait time: ~15 mins';
            waitlistStatus.style.backgroundColor = 'rgba(255, 193, 7, 0.1)';
            waitlistStatus.style.borderColor = 'rgba(255, 193, 7, 0.3)';
        }, 15000);
    }

    // --- Parallax Storytelling Timeline ---
    const parallaxBgs = document.querySelectorAll('.parallax-bg');
    const imgAccents = document.querySelectorAll('.img-accent[data-speed]');
    // Note: lenis handles the main scroll, we hook into it or just use native window scroll
    window.addEventListener('scroll', () => {
        const scrolled = window.scrollY;

        // Background Parallax
        parallaxBgs.forEach(bg => {
            const speed = bg.getAttribute('data-speed') || 0.5;
            const yPos = -(scrolled * speed);
            bg.style.transform = `translateY(${yPos}px)`;
        });

        // Floating Image Parallax
        imgAccents.forEach(img => {
            const speed = img.getAttribute('data-speed') || 0.2;
            const bounding = img.getBoundingClientRect();
            // only translate if in view roughly
            if (bounding.top < window.innerHeight && bounding.bottom > 0) {
                const yPos = (window.innerHeight - bounding.top) * speed * 0.1;
                img.style.transform = `translateY(-${yPos}px)`;
            }
        });
    });

    // --- Social Proof: Recent Booking Notifications ---
    const toast = document.getElementById('notification-toast');
    const toastMsg = document.getElementById('toast-msg');

    const locations = ['Vastrapur', 'Satellite', 'Bodakdev', 'Prahlad Nagar', 'Navrangpura', 'Ambawadi'];
    const actions = ['booked a table', 'ordered a Family Pack', 'reserved for a Birthday', 'booked for 4 people'];

    function showRecentAction() {
        if (!toast) return;

        const randomLoc = locations[Math.floor(Math.random() * locations.length)];
        const randomAct = actions[Math.floor(Math.random() * actions.length)];

        toastMsg.innerHTML = `Someone from <strong>${randomLoc}</strong> just ${randomAct}!`;

        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 5000);
    }

    // Initial toast after 8 seconds, then every 25-40 seconds
    setTimeout(() => {
        showRecentAction();
        setInterval(showRecentAction, Math.floor(Math.random() * 15000) + 25000);
    }, 8000);

});
