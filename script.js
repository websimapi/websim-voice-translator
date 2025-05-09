document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const welcomeScreen = document.getElementById('welcome-screen');
    const translatorApp = document.getElementById('translator-app');
    const startExperienceBtn = document.getElementById('start-experience');
    const sourceLanguageSelect = document.getElementById('source-language');
    const targetLanguageSelect = document.getElementById('target-language');
    const swapIcon = document.querySelector('.swap-icon');
    const inputText = document.getElementById('input-text');
    const recordButton = document.getElementById('record-button');
    const translateButton = document.getElementById('translate-button');
    const translationText = document.getElementById('translation-text');
    const playTranslationBtn = document.getElementById('play-translation');

    // Two-way conversation elements
    const oneWayModeBtn = document.getElementById('one-way-mode');
    const twoWayModeBtn = document.getElementById('two-way-mode');
    const conversationStatus = document.getElementById('conversation-status');
    const speaker1Language = document.getElementById('speaker1-language');

    // Languages
    const languages = [
        { code: 'en', name: 'English' },
        { code: 'es', name: 'Spanish' },
        { code: 'fr', name: 'French' },
        { code: 'de', name: 'German' },
        { code: 'it', name: 'Italian' },
        { code: 'pt', name: 'Portuguese' },
        { code: 'ru', name: 'Russian' },
        { code: 'zh', name: 'Chinese' },
        { code: 'ja', name: 'Japanese' },
        { code: 'ko', name: 'Korean' },
        { code: 'ar', name: 'Arabic' },
        { code: 'hi', name: 'Hindi' }
    ];

    // Gender selectors
    const sourceGenderMale = document.getElementById('source-male');
    const sourceGenderFemale = document.getElementById('source-female');
    const targetGenderMale = document.getElementById('target-male');
    const targetGenderFemale = document.getElementById('target-female');

    // Populate language selectors
    languages.forEach(lang => {
        const sourceOption = document.createElement('option');
        sourceOption.value = lang.code;
        sourceOption.textContent = lang.name;
        sourceLanguageSelect.appendChild(sourceOption);

        const targetOption = document.createElement('option');
        targetOption.value = lang.code;
        targetOption.textContent = lang.name;
        targetLanguageSelect.appendChild(targetOption);
    });

    // Set default values
    sourceLanguageSelect.value = 'en';
    targetLanguageSelect.value = 'es';

    // Variables for recording
    let mediaRecorder;
    let audioChunks = [];
    let isRecording = false;
    let audioContext;
    let audioBlob;
    let translatedAudioUrl = null;

    // Two-way conversation variables
    let isTwoWayMode = false;
    let currentSpeaker = 1; // 1 = first speaker, 2 = second speaker

    // Start the experience (get permissions and show the app)
    startExperienceBtn.addEventListener('click', async () => {
        try {
            // Initialize the audio context
            audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // Request microphone permission
            await navigator.mediaDevices.getUserMedia({ audio: true });

            // Show the translator app
            welcomeScreen.classList.add('hidden');
            translatorApp.classList.remove('hidden');
        } catch (error) {
            console.error('Error starting experience:', error);
            alert('Could not access microphone. You can still use the text input feature.');

            // Show the translator app without microphone permission
            welcomeScreen.classList.add('hidden');
            translatorApp.classList.remove('hidden');
        }
    });

    // Mode switching
    oneWayModeBtn.addEventListener('click', () => {
        if (!oneWayModeBtn.classList.contains('active')) {
            oneWayModeBtn.classList.add('active');
            twoWayModeBtn.classList.remove('active');
            isTwoWayMode = false;
            conversationStatus.classList.add('hidden');
            resetTranslation();
        }
    });

    twoWayModeBtn.addEventListener('click', () => {
        if (!twoWayModeBtn.classList.contains('active')) {
            twoWayModeBtn.classList.add('active');
            oneWayModeBtn.classList.remove('active');
            isTwoWayMode = true;
            conversationStatus.classList.remove('hidden');
            updateSpeakerUI();
            resetTranslation();
        }
    });

    // Swap languages
    swapIcon.addEventListener('click', () => {
        const tempLang = sourceLanguageSelect.value;
        sourceLanguageSelect.value = targetLanguageSelect.value;
        targetLanguageSelect.value = tempLang;

        // Also swap gender selection
        const tempGender = sourceGenderMale.checked ? 'male' : 'female';
        if (targetGenderMale.checked) {
            sourceGenderMale.checked = true;
        } else {
            sourceGenderFemale.checked = true;
        }

        if (tempGender === 'male') {
            targetGenderMale.checked = true;
        } else {
            targetGenderFemale.checked = true;
        }

        if (isTwoWayMode) {
            updateSpeakerUI();
        }
    });

    // Update language selectors based on current mode and speaker
    sourceLanguageSelect.addEventListener('change', updateSpeakerUI);
    targetLanguageSelect.addEventListener('change', updateSpeakerUI);

    // Record button functionality
    recordButton.addEventListener('mousedown', startRecording);
    recordButton.addEventListener('touchstart', startRecording);
    recordButton.addEventListener('mouseup', stopRecording);
    recordButton.addEventListener('mouseleave', stopRecording);
    recordButton.addEventListener('touchend', stopRecording);

    async function startRecording(e) {
        e.preventDefault();

        if (isRecording) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            isRecording = true;
            recordButton.classList.add('recording');
            recordButton.querySelector('span').textContent = 'Recording...';

            audioChunks = [];
            mediaRecorder = new MediaRecorder(stream);

            mediaRecorder.addEventListener('dataavailable', event => {
                audioChunks.push(event.data);
            });

            mediaRecorder.addEventListener('stop', async () => {
                audioBlob = new Blob(audioChunks, { type: 'audio/wav' });

                // Convert speech to text
                await speechToText(audioBlob);

                // Release the microphone
                stream.getTracks().forEach(track => track.stop());
            });

            mediaRecorder.start();
        } catch (error) {
            console.error('Error starting recording:', error);
            alert('Failed to start recording. Please check your microphone permissions.');
            recordButton.classList.remove('recording');
            recordButton.querySelector('span').textContent = 'Hold to Speak';
            isRecording = false;
        }
    }

    function stopRecording(e) {
        e.preventDefault();

        if (!isRecording || !mediaRecorder) return;

        recordButton.classList.remove('recording');
        recordButton.querySelector('span').textContent = 'Hold to Speak';
        isRecording = false;

        mediaRecorder.stop();
    }

    async function speechToText(audioBlob) {
        // Create an audio element to play back the recording
        const audioURL = URL.createObjectURL(audioBlob);

        // Convert the blob to base64 for the LLM
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);

        reader.onloadend = async () => {
            const base64Audio = reader.result.split(',')[1];

            // Here we would send the audio to a speech-to-text service
            // For now, we'll simulate this with a placeholder

            // Since we don't have direct access to an STT API,
            // we'll simulate it with a timeout
            inputText.value = "Transcribing...";

            setTimeout(() => {
                // This is a simulated result - in a real app, you'd connect to an STT service
                inputText.value = "This is simulated speech recognition text. In a real implementation, this would be the transcribed speech.";

                // Auto-translate after transcription in two-way mode
                if (isTwoWayMode) {
                    translateButton.click();
                }
            }, 1500);
        };
    }

    // Translate button functionality
    translateButton.addEventListener('click', async () => {
        const text = inputText.value.trim();
        if (!text) {
            alert('Please enter text or record your voice first.');
            return;
        }

        translateButton.disabled = true;
        translateButton.querySelector('span').textContent = 'Translating...';
        translationText.textContent = 'Working on translation...';

        try {
            await translateText(text);
        } finally {
            translateButton.disabled = false;
            translateButton.querySelector('span').textContent = 'Translate';
        }
    });

    async function translateText(text) {
        // Get the correct source and target languages based on current speaker
        let sourceLanguage, targetLanguage, targetGender;

        if (isTwoWayMode && currentSpeaker === 2) {
            // For speaker 2, we reverse the direction
            sourceLanguage = targetLanguageSelect.value;
            targetLanguage = sourceLanguageSelect.value;
            targetGender = sourceGenderMale.checked ? 'male' : 'female';
        } else {
            // Normal direction (speaker 1 or one-way mode)
            sourceLanguage = sourceLanguageSelect.value;
            targetLanguage = targetLanguageSelect.value;
            targetGender = targetGenderMale.checked ? 'male' : 'female';
        }

        try {
            // Get translation from LLM
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are a translator. Translate the provided text from ${getLanguageName(sourceLanguage)} to ${getLanguageName(targetLanguage)}. Only return the translated text without explanations or commentary.`
                    },
                    {
                        role: "user",
                        content: text
                    }
                ]
            });

            const translatedText = completion.content;
            translationText.textContent = translatedText;

            // Generate speech from translated text
            await textToSpeech(translatedText, targetLanguage, targetGender);
        } catch (error) {
            console.error('Translation error:', error);
            translationText.textContent = 'Error during translation. Please try again.';
            playTranslationBtn.disabled = true;
        }
    }

    async function textToSpeech(text, language, gender) {
        try {
            // Use websim.textToSpeech to convert the translated text to speech
            const result = await websim.textToSpeech({
                text: text,
                voice: `${language}-${gender}`
            });

            translatedAudioUrl = result.url;
            playTranslationBtn.disabled = false;

            // Automatically play the audio once it's generated
            playTranslatedAudio();
        } catch (error) {
            console.error('Text-to-speech error:', error);
            alert('Failed to generate speech from translation.');
            playTranslationBtn.disabled = true;
        }
    }

    // Play translated audio
    playTranslationBtn.addEventListener('click', playTranslatedAudio);

    // Function to play the translated audio
    function playTranslatedAudio() {
        if (translatedAudioUrl) {
            const audio = new Audio(translatedAudioUrl);
            audio.play();

            // In two-way mode, switch speakers after audio finishes playing
            if (isTwoWayMode) {
                audio.onended = () => {
                    switchSpeaker();
                };
            }
        }
    }

    // Function to switch speakers in two-way mode
    function switchSpeaker() {
        if (isTwoWayMode) {
            currentSpeaker = currentSpeaker === 1 ? 2 : 1;
            updateSpeakerUI();
            resetTranslation();
        }
    }

    // Update the UI based on current speaker
    function updateSpeakerUI() {
        if (!isTwoWayMode) return;

        const speakerElement = document.querySelector('.speaker-indicator');
        const speakerIcon = speakerElement.querySelector('.speaker-icon');
        const speakerLabel = speakerElement.querySelector('.speaker-label');

        if (currentSpeaker === 1) {
            speakerIcon.className = 'speaker-icon speaker1-icon';
            speakerIcon.textContent = '1';
            speakerLabel.innerHTML = `Speak in <span id="speaker1-language">${getLanguageName(sourceLanguageSelect.value)}</span>`;
        } else {
            speakerIcon.className = 'speaker-icon speaker2-icon';
            speakerIcon.textContent = '2';
            speakerLabel.innerHTML = `Speak in <span id="speaker2-language">${getLanguageName(targetLanguageSelect.value)}</span>`;
        }
    }

    // Reset the translation fields
    function resetTranslation() {
        inputText.value = '';
        translationText.textContent = '';
        playTranslationBtn.disabled = true;
    }

    // Helper function to get language name from code
    function getLanguageName(code) {
        const language = languages.find(lang => lang.code === code);
        return language ? language.name : code;
    }
});