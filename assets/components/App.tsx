import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Button, CssBaseline, TextField, Accordion, AccordionSummary, AccordionDetails, Typography, Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SnackbarAlert from '@/assets/components/SnackbarAlert';
import SelectAutocomplete from '@/assets/components/SelectAutocomplete';
import CustomSlider from '@/assets/components/CustomSlider';
import useFetch from '@/assets/custom hooks/useFetch';
import useTTS from '@/assets/custom hooks/useTTS';
import { storage } from '#imports';
import ButtonAppBar from '@/assets/components/ButtonAppBar';
import TemporaryDrawer from '@/assets/components/TemporaryDrawer';
import { useTheme, ThemeProvider, createTheme } from '@mui/material/styles';

const ColorModeContext = createContext({ toggleColorMode: () => { } });

const currentVoiceItem = storage.defineItem<Record<string, any>>('local:currentVoice');
const currentSettingsItem = storage.defineItem<Record<string, any>>('local:currentSettings');
const textItem = storage.defineItem<string>('session:text');
const colorModeItem = storage.defineItem<'light' | 'dark'>('local:colorMode', { defaultValue: 'light' });

const voiceReducer = (state: any, action: any) => {
    let currentVoice;
    switch (action.type) {
        case 'select_language':
            currentVoice = { language: action.value, country: '', voice: '' };
            break;
        case 'select_country':
            currentVoice = { ...state, country: action.value, voice: '' };
            break;
        case 'select_voice':
            currentVoice = { ...state, voice: action.value };
            break;
        case 'set_voice':
            currentVoice = { ...action.value };
            break;
        default:
            return state;
    }

    currentVoiceItem.setValue(currentVoice);
    return { ...currentVoice };
};

const textReducer = (state: any, action: any) => {
    switch (action.type) {
        case 'set_text':
            return action.value;
        default:
            return state;
    }
};

const alertReducer = (state: any, action: any) => {
    switch (action.type) {
        case 'close_alert':
            return { ...state, open: false };
        case 'voices_error':
            return { open: true, alert: { severity: 'error', msg: '加载语音列表时出错' } };
        case 'audio_error':
            return { open: true, alert: { severity: 'error', msg: '生成音频时出错' } };
        case 'generate_audio':
            return { open: true, alert: { severity: 'info', msg: '正在生成音频...', icon: 'circular-progress' } };
        case 'no_voice_selected':
            return { open: true, alert: { severity: 'warning', msg: '请选择语音' } };
        default:
            return state;
    }
};

const settingsReducer = (state: any, action: any) => {
    let currentSettings;
    switch (action.type) {
        case 'set_rate':
            currentSettings = { ...state, rate: action.value };
            break;
        case 'set_pitch':
            currentSettings = { ...state, pitch: action.value };
            break;
        case 'set_settings':
            currentSettings = { ...action.value };
            break;
        default:
            return state;
    }

    currentSettingsItem.setValue(currentSettings);
    return { ...currentSettings };
};

function App() {
    const theme = useTheme();
    const colorMode = useContext(ColorModeContext);

    const [voiceState, voiceDispatch] = useReducer(voiceReducer, {
        language: '',
        country: '',
        voice: null,
    });

    const [text, textDispatch] = useReducer(textReducer, '');

    const [alertState, alertDispatch] = useReducer(alertReducer, {
        open: false,
        alert: {}
    });

    const [settings, settingsDispatch] = useReducer(settingsReducer, {
        rate: 0,
        pitch: 0,
    });

    // Load data from server
    const [voicesLoading, voicesError, languages, countries, voices] = useFetch(voiceState);

    const { audioUrl, audioLoading, audioError, generateAudio } = useTTS();

    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    const toggleDrawer = (open: boolean) => {
        setIsDrawerOpen(open);
    };

    const handleOpenReader = () => {
        const readerUrl = browser.runtime.getURL('/reader.html');
        browser.tabs.create({ url: readerUrl, active: true });
    };

    const handleChange = (value: string, type: string) => {
        if (!value) return;

        voiceDispatch({ type, value });
        alertDispatch({ type: 'close_alert' });
    };

    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        textDispatch({ type: 'set_text', value: e.target.value });
    };

    const handleSliderChange = (value: number, type: string) => {
        settingsDispatch({ type, value });
    };

    const handleClose = (event?: React.SyntheticEvent | Event, reason?: string) => {
        if (reason === 'clickaway') {
            return;
        }
        alertDispatch({ type: 'close_alert' });
    };

    const handleSubmit = () => {
        alertDispatch({ type: 'generate_audio' });
        generateAudio(text, voiceState.voice.shortName, settings);
    };

    // The listener function captures the state at the time it was defined, and it doesn't get updated state values when they change.
    // To get the updated values, we use refs to store the state values and update them in the useEffect hook.
    const voiceStateRef = useRef(voiceState);
    const settingsRef = useRef(settings);

    useEffect(() => {
        voiceStateRef.current = voiceState;
        settingsRef.current = settings;
    }, [voiceState, settings]);

    useEffect(() => {
        // If side panel is open, clicking on context menu item will change text in storage => listen for changes => generate audio
        const unwatch = textItem.watch((newValue) => {
            if (!newValue) return;
            textDispatch({ type: 'set_text', value: newValue });
            textItem.removeValue();
            if (voiceStateRef.current && voiceStateRef.current.voice) {
                alertDispatch({ type: 'generate_audio' });
                generateAudio(newValue!, voiceStateRef.current.voice.shortName, settingsRef.current);
            }
            else {
                alertDispatch({ type: 'no_voice_selected' });
            }
        });

        (async () => {
            const currentVoice = await currentVoiceItem.getValue();
            const currentSettings = await currentSettingsItem.getValue();
            if (currentVoice) voiceDispatch({ type: 'set_voice', value: currentVoice });
            if (currentSettings) settingsDispatch({ type: 'set_settings', value: currentSettings });
            const storageText = await textItem.getValue();
            if (storageText) {
                textDispatch({ type: 'set_text', value: storageText });
                textItem.removeValue();
                if (currentVoice && currentVoice.voice) {
                    alertDispatch({ type: 'generate_audio' });
                    generateAudio(storageText, currentVoice.voice.shortName, currentSettings || settings);
                }
                else {
                    alertDispatch({ type: 'no_voice_selected' });
                }
            }
        })();
    }, []);

    useEffect(() => {
        if (audioUrl) {
            alertDispatch({ type: 'close_alert' });
        }
    }, [audioUrl]);

    useEffect(() => {
        if (voicesError) alertDispatch({ type: 'voices_error' });
        else if (audioError) alertDispatch({ type: 'audio_error' });
    }, [voicesError, audioError]);

    return (
        <>
            <CssBaseline />
            <TemporaryDrawer open={isDrawerOpen} toggleDrawer={toggleDrawer} />
            <ButtonAppBar
                menuClick={() => toggleDrawer(true)}
                toggleColorMode={colorMode.toggleColorMode}
                colorMode={theme.palette.mode}
                onOpenReader={handleOpenReader}
            />
            <Grid container margin={1} rowSpacing={2} columns={1}>
                {/* 语音配置 Accordion */}
                <Grid size={1}>
                    <Accordion
                        defaultExpanded={false}
                        sx={{
                            bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                            boxShadow: 'none',
                            borderRadius: '8px !important',
                            '&:before': {
                                display: 'none',
                            },
                        }}
                    >
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            sx={{
                                borderRadius: '8px',
                                '& .MuiAccordionSummary-content': {
                                    my: 1,
                                },
                            }}
                        >
                            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                语音配置
                            </Typography>
                        </AccordionSummary>
                        <AccordionDetails sx={{ pt: 0, pb: 2 }}>
                            <Grid container spacing={2}>
                                {/* 语音选择 */}
                                <Grid size={12}>
                                    <Typography variant="body2" sx={{ mb: 1.5, fontWeight: 600, color: 'text.secondary' }}>
                                        语音选择
                                    </Typography>
                                    <Grid container spacing={2}>
                                        <Grid size={12}>
                                            <SelectAutocomplete
                                                options={languages}
                                                label="语言"
                                                loading={voicesLoading}
                                                value={voiceState.language}
                                                onChange={(e: any, value: string) => handleChange(value, 'select_language')}
                                            />
                                        </Grid>
                                        <Grid size={12}>
                                            <SelectAutocomplete
                                                options={countries}
                                                label="国家/地区"
                                                value={voiceState.country}
                                                onChange={(e: any, value: string) => handleChange(value, 'select_country')}
                                                isDisabled={!voiceState.language.length}
                                            />
                                        </Grid>
                                        <Grid size={12}>
                                            <SelectAutocomplete
                                                options={Object.keys(voices)}
                                                label="语音"
                                                value={voiceState.voice && voiceState.voice.name}
                                                onChange={(e: any, value: string) => handleChange(voices[value], 'select_voice')}
                                                isDisabled={!voiceState.country.length}
                                            />
                                        </Grid>
                                    </Grid>
                                </Grid>

                                {/* 语音设置 */}
                                <Grid size={12}>
                                    <Typography variant="body2" sx={{ mb: 1.5, mt: 1, fontWeight: 600, color: 'text.secondary' }}>
                                        语音设置
                                    </Typography>
                                    <Grid container spacing={2}>
                                        <Grid size={12}>
                                            <CustomSlider
                                                value={settings.rate}
                                                labels={['慢', '默认', '快']}
                                                min={-50}
                                                max={50}
                                                defaultValue={0}
                                                label='语速'
                                                onChange={(e: any, value: number) => handleSliderChange(value, 'set_rate')}
                                            />
                                        </Grid>
                                        <Grid size={12}>
                                            <CustomSlider
                                                value={settings.pitch}
                                                labels={['低', '默认', '高']}
                                                min={-50}
                                                max={50}
                                                defaultValue={0}
                                                label='音调'
                                                onChange={(e: any, value: number) => handleSliderChange(value, 'set_pitch')}
                                            />
                                        </Grid>
                                    </Grid>
                                </Grid>
                            </Grid>
                        </AccordionDetails>
                    </Accordion>
                </Grid>

                <Grid size={1}>
                    <TextField
                        value={text}
                        onChange={handleTextChange}
                        fullWidth
                        label='文本'
                        placeholder='请输入要朗读的文本'
                        multiline
                        minRows={3}
                        maxRows={20}
                    />
                </Grid>
                <Grid size={1} container spacing={2}>
                    <Button
                        variant='contained'
                        sx={{ padding: '.75rem' }}
                        disabled={audioLoading || !voiceState.voice || !text.trim().length}
                        fullWidth
                        onClick={handleSubmit}
                    >
                        生成音频
                    </Button>
                </Grid>
                <Grid size={1}>
                    <audio src={audioUrl} autoPlay controls style={{ width: '100%' }}></audio>
                </Grid>
            </Grid>
            <SnackbarAlert open={alertState.open} alert={alertState.alert} onClose={handleClose} />
        </>
    );
}

export default function ToggleColorMode() {
    const [mode, setMode] = useState<'light' | 'dark'>('light');
    const colorMode = useMemo(
        () => ({
            toggleColorMode: () => {
                setMode((prevMode) => {
                    const currentMode = prevMode === 'light' ? 'dark' : 'light';
                    colorModeItem.setValue(currentMode);
                    return currentMode;
                });
            },
        }),
        [],
    );

    const components = {
        dark: {
            MuiButton: {
                styleOverrides: {
                    contained: {
                        color: 'white',
                        backgroundColor: '#304ffe',
                        '&:hover': {
                            backgroundColor: '#1e40ff',

                        }
                    }
                },
            },
            MuiAlert: {
                styleOverrides: {
                    filledSuccess: {
                        backgroundColor: 'green',
                        color: 'white'
                    },
                    filledError: {
                        backgroundColor: 'red',
                        color: 'white'
                    },
                    filledWarning: {
                        // backgroundColor: 'orange',
                        color: 'white'
                    },
                    filledInfo: {
                        backgroundColor: '#304ffe',
                        color: 'white'
                    },
                }
            }
        },
        light: {
            MuiAlert: {
                styleOverrides: {
                    filledInfo: {
                        backgroundColor: '#00e5ff',
                        color: 'black'
                    }
                }
            }
        }
    }

    const theme = useMemo(
        () =>
            createTheme({
                palette: {
                    mode,
                },
                components: components[mode]
            }),
        [mode],
    );

    useEffect(() => {
        (async () => {
            const colorModeValue = await colorModeItem.getValue();
            setMode(colorModeValue);
        })();
    }, []);

    return (
        <ColorModeContext.Provider value={colorMode}>
            <ThemeProvider theme={theme}>
                <App />
            </ThemeProvider>
        </ColorModeContext.Provider>
    );
};
