import { API_ENDPOINTS, apiGet, apiPost } from '../config/api';
import { determineErrorType, ERROR_TYPES } from './apiService';
import { isDemoMode, demoDelay, DEMO_POINTS } from '../demo/mockData';

/**
 * Сервис для работы с баллами БРС
 */
const pointsService = {
    /**
     * Получение баллов пользователя
     * @param {string} initData - Данные инициализации Telegram
     * @returns {Promise} - Промис с данными о баллах
     */
    getPoints: async (initData) => {
        if (isDemoMode()) {
            await demoDelay();
            return DEMO_POINTS.points;
        }
        try {
            const response = await fetch(`/api/${API_ENDPOINTS.GET_POINTS}?initData=${encodeURIComponent(initData)}`);

            // Получаем тело ответа
            const responseText = await response.text();

            // Проверяем на типичные ошибки подписки в тексте ответа
            if (responseText.includes("Прокси не хватает. Оформи подписку")) {
                throw new Error("SUBSCRIPTION_ERROR: Прокси не хватает. Оформите подписку для просмотра баллов");
            }

            if (responseText.includes("Оформи/Продли Подписку") ||
                responseText.includes("Оформи подписку") ||
                responseText.includes("Продли подписку")) {
                throw new Error("SUBSCRIPTION_ERROR: Требуется оформить или продлить подписку");
            }

            // Пытаемся распарсить ответ как JSON
            try {
                const data = JSON.parse(responseText);
                return data;
            } catch (e) {
                // Если не удалось распарсить как JSON, но ответ успешный
                if (response.ok) {
                    return []; // Возвращаем пустой массив, чтобы избежать ошибки
                }

                // Определяем тип ошибки
                const errorType = determineErrorType(responseText);
                if (errorType === ERROR_TYPES.SUBSCRIPTION_REQUIRED) {
                    throw new Error(`SUBSCRIPTION_ERROR: ${responseText}`);
                }

                // Если не удалось распарсить ответ и он не успешный, выбрасываем ошибку
                throw new Error(responseText || "Ошибка получения баллов");
            }
        } catch (error) {
            // Проверяем, является ли ошибка связанной с подпиской
            const errorType = determineErrorType(error.message);
            if (errorType === ERROR_TYPES.SUBSCRIPTION_REQUIRED && !error.message.includes("SUBSCRIPTION_ERROR")) {
                throw new Error(`SUBSCRIPTION_ERROR: ${error.message}`);
            }

            // Проверяем на другие специфические проблемы с API
            if (error.message.includes("Что то пошло не так ;(")) {
                throw new Error("Произошла ошибка на сервере. Пожалуйста, попробуйте позже.");
            }

            throw error;
        }
    },

    /**
     * Сравнение баллов нескольких пользователей
     * @param {string} initData - Данные инициализации Telegram
     * @param {number[]} userIds - Список Telegram ID для сравнения
     * @returns {Promise} - Промис с данными сравнения
     */
    comparePoints: async (initData, userIds) => {
        return apiPost(API_ENDPOINTS.GET_POINTS_COMPARE, {
            initData,
            user_ids: userIds,
        });
    },

    /**
     * Получение прогноза баллов за посещаемость
     * Формула: 30 / (всего_занятий − кол_У) × кол_посещений(+)
     * @param {string} initData - Данные инициализации Telegram
     * @returns {Promise} - Промис с прогнозом по каждому предмету
     */
    getAttendanceForecast: async (initData) => {
        if (isDemoMode()) {
            await demoDelay();
            return [
                {
                    subject: 'Математический анализ', score: 16.88, max_score: 30,
                    total_lessons: 16, present: 9, absent: 2, excused: 0, future: 5,
                    future_lessons: [
                        { date: '2026-04-14', time: '10:20', type: 'ЛК', will_attend: false },
                        { date: '2026-04-16', time: '12:40', type: 'ПР', will_attend: false },
                        { date: '2026-04-21', time: '10:20', type: 'ЛК', will_attend: false },
                        { date: '2026-04-23', time: '12:40', type: 'ПР', will_attend: false },
                        { date: '2026-04-28', time: '10:20', type: 'ЛК', will_attend: false },
                    ]
                },
                {
                    subject: 'Физика', score: 18.0, max_score: 30,
                    total_lessons: 12, present: 6, absent: 2, excused: 0, future: 4,
                    future_lessons: [
                        { date: '2026-04-15', time: '08:30', type: 'ЛК', will_attend: false },
                        { date: '2026-04-17', time: '14:20', type: 'ПР', will_attend: false },
                        { date: '2026-04-22', time: '08:30', type: 'ЛК', will_attend: false },
                        { date: '2026-04-24', time: '14:20', type: 'ПР', will_attend: false },
                    ]
                },
                {
                    subject: 'Операционные системы', score: 22.5, max_score: 30,
                    total_lessons: 10, present: 6, absent: 1, excused: 1, future: 2,
                    future_lessons: [
                        { date: '2026-04-18', time: '10:20', type: 'ПР', will_attend: false },
                        { date: '2026-04-25', time: '10:20', type: 'ПР', will_attend: false },
                    ]
                },
            ];
        }
        try {
            const response = await fetch(`/api/${API_ENDPOINTS.GET_ATTENDANCE_FORECAST}?initData=${encodeURIComponent(initData)}`);
            const responseText = await response.text();

            if (responseText.includes("Прокси не хватает. Оформи подписку") ||
                responseText.includes("Оформи/Продли Подписку")) {
                throw new Error("SUBSCRIPTION_ERROR: Требуется подписка");
            }

            try {
                return JSON.parse(responseText);
            } catch (e) {
                if (response.ok) return [];
                throw new Error(responseText || "Ошибка получения прогноза посещаемости");
            }
        } catch (error) {
            const errorType = determineErrorType(error.message);
            if (errorType === ERROR_TYPES.SUBSCRIPTION_REQUIRED && !error.message.includes("SUBSCRIPTION_ERROR")) {
                throw new Error(`SUBSCRIPTION_ERROR: ${error.message}`);
            }
            throw error;
        }
    }
};

export default pointsService;